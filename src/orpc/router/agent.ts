import { ORPCError } from "@orpc/server";
import { and, asc, count, eq, ilike, or, type SQL } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { agentKeys, agents } from "@/db/schema";
import { generateApiKey } from "@/lib/api-keys/keys";
import { writeAudit } from "@/lib/audit/write";
import { canManageAgents, requireWorkspaceRole } from "@/lib/authz/workspace";
import { isUniqueViolation } from "@/lib/db/errors";
import { LIMITS } from "@/lib/limits";

import { protectedProcedure } from "../procedure";

const workspaceSlugSchema = z.string().min(1).max(LIMITS.name);
const agentNameSchema = z.string().trim().min(1).max(LIMITS.name);
const agentDescriptionSchema = z
  .string()
  .max(LIMITS.description)
  .nullable()
  .optional();

const keySelect = {
  keyPrefix: agentKeys.keyPrefix,
  lastUsedAt: agentKeys.lastUsedAt,
  revokedAt: agentKeys.revokedAt,
  keyCreatedAt: agentKeys.createdAt,
} as const;

const agentSelect = {
  id: agents.id,
  workspaceId: agents.workspaceId,
  name: agents.name,
  description: agents.description,
  createdAt: agents.createdAt,
  updatedAt: agents.updatedAt,
  ...keySelect,
} as const;

type AgentRow = {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
  keyPrefix: string | null;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  keyCreatedAt: Date | null;
};

const toAgentWithKey = (row: AgentRow) => ({
  id: row.id,
  workspaceId: row.workspaceId,
  name: row.name,
  description: row.description,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  key: row.keyPrefix
    ? {
        keyPrefix: row.keyPrefix,
        lastUsedAt: row.lastUsedAt,
        revokedAt: row.revokedAt,
        createdAt: row.keyCreatedAt ?? row.createdAt,
      }
    : null,
});

const requireAgent = async (
  workspaceId: string,
  agentId: string,
): Promise<AgentRow> => {
  const [row] = await db
    .select(agentSelect)
    .from(agents)
    .leftJoin(agentKeys, eq(agentKeys.agentId, agents.id))
    .where(and(eq(agents.id, agentId), eq(agents.workspaceId, workspaceId)))
    .limit(1);
  if (!row) {
    throw new ORPCError("NOT_FOUND", { message: "Agent not found" });
  }
  return row;
};

const conflictError = (): ORPCError<"CONFLICT", undefined> =>
  new ORPCError("CONFLICT", {
    message: "An agent with this name already exists",
  });

export const agentRouter = {
  list: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        page: z.number().int().positive().default(1),
        limit: z.number().int().positive().max(LIMITS.pageMax).default(20),
        search: z.string().max(LIMITS.name).optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        () => true,
      );
      const conditions: SQL[] = [eq(agents.workspaceId, access.workspace.id)];
      const search = input.search?.trim();
      if (search) {
        const pattern = `%${search}%`;
        const searchCondition = or(
          ilike(agents.name, pattern),
          ilike(agents.description, pattern),
        );
        if (searchCondition) {
          conditions.push(searchCondition);
        }
      }
      const whereClause = and(...conditions);
      const offset = (input.page - 1) * input.limit;

      const [rows, [{ total }]] = await Promise.all([
        db
          .select(agentSelect)
          .from(agents)
          .leftJoin(agentKeys, eq(agentKeys.agentId, agents.id))
          .where(whereClause)
          .orderBy(asc(agents.name))
          .limit(input.limit)
          .offset(offset),
        db.select({ total: count() }).from(agents).where(whereClause),
      ]);

      return {
        data: rows.map(toAgentWithKey),
        pagination: {
          page: input.page,
          limit: input.limit,
          total: Number(total),
        },
      };
    }),

  get: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        id: z.string().uuid(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        () => true,
      );
      const row = await requireAgent(access.workspace.id, input.id);
      return toAgentWithKey(row);
    }),

  create: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        name: agentNameSchema,
        description: agentDescriptionSchema,
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canManageAgents,
      );
      const generated = generateApiKey();

      const created = await db
        .transaction(async (tx) => {
          let agent: typeof agents.$inferSelect;
          try {
            const [inserted] = await tx
              .insert(agents)
              .values({
                workspaceId: access.workspace.id,
                name: input.name,
                description: input.description ?? null,
              })
              .returning();
            if (!inserted) {
              throw new Error("Failed to create agent");
            }
            agent = inserted;
          } catch (error) {
            if (isUniqueViolation(error)) {
              throw conflictError();
            }
            throw error;
          }

          await tx.insert(agentKeys).values({
            agentId: agent.id,
            workspaceId: access.workspace.id,
            keyPrefix: generated.keyPrefix,
            keyHash: generated.keyHash,
          });

          await writeAudit(tx, {
            workspaceId: access.workspace.id,
            actorUserId: context.user.id,
            action: "agent.created",
            targetType: "agent",
            targetId: agent.id,
            metadata: { name: agent.name },
          });
          await writeAudit(tx, {
            workspaceId: access.workspace.id,
            actorUserId: context.user.id,
            action: "agent.key_created",
            targetType: "agent",
            targetId: agent.id,
            metadata: { keyPrefix: generated.keyPrefix },
          });

          return agent;
        })
        .catch((error: unknown) => {
          if (isUniqueViolation(error)) {
            throw conflictError();
          }
          throw error;
        });

      return {
        agent: {
          id: created.id,
          workspaceId: created.workspaceId,
          name: created.name,
          description: created.description,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        },
        apiKey: generated.key,
      };
    }),

  update: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        id: z.string().uuid(),
        name: agentNameSchema.optional(),
        description: agentDescriptionSchema,
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canManageAgents,
      );
      await requireAgent(access.workspace.id, input.id);

      const patch: {
        name?: string;
        description?: string | null;
        updatedAt: Date;
      } = {
        updatedAt: new Date(),
      };
      if (input.name !== undefined) {
        patch.name = input.name;
      }
      if (input.description !== undefined) {
        patch.description = input.description;
      }

      let updated: typeof agents.$inferSelect;
      try {
        const [row] = await db
          .update(agents)
          .set(patch)
          .where(
            and(
              eq(agents.id, input.id),
              eq(agents.workspaceId, access.workspace.id),
            ),
          )
          .returning();
        if (!row) {
          throw new ORPCError("NOT_FOUND", { message: "Agent not found" });
        }
        updated = row;
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw conflictError();
        }
        throw error;
      }

      await writeAudit(db, {
        workspaceId: access.workspace.id,
        actorUserId: context.user.id,
        action: "agent.updated",
        targetType: "agent",
        targetId: updated.id,
        metadata: {
          name: updated.name,
          description: updated.description,
        },
      });

      return updated;
    }),

  delete: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        id: z.string().uuid(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canManageAgents,
      );
      const [deleted] = await db
        .delete(agents)
        .where(
          and(
            eq(agents.id, input.id),
            eq(agents.workspaceId, access.workspace.id),
          ),
        )
        .returning();
      if (!deleted) {
        throw new ORPCError("NOT_FOUND", { message: "Agent not found" });
      }
      await writeAudit(db, {
        workspaceId: access.workspace.id,
        actorUserId: context.user.id,
        action: "agent.deleted",
        targetType: "agent",
        targetId: deleted.id,
        metadata: { name: deleted.name },
      });
      return { success: true };
    }),

  rotateKey: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        id: z.string().uuid(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canManageAgents,
      );
      await requireAgent(access.workspace.id, input.id);
      const generated = generateApiKey();

      await db.transaction(async (tx) => {
        const [existing] = await tx
          .select({ id: agentKeys.id })
          .from(agentKeys)
          .where(eq(agentKeys.agentId, input.id))
          .limit(1);

        if (existing) {
          await tx
            .update(agentKeys)
            .set({
              keyPrefix: generated.keyPrefix,
              keyHash: generated.keyHash,
              revokedAt: null,
              lastUsedAt: null,
              createdAt: new Date(),
            })
            .where(eq(agentKeys.id, existing.id));
        } else {
          await tx.insert(agentKeys).values({
            agentId: input.id,
            workspaceId: access.workspace.id,
            keyPrefix: generated.keyPrefix,
            keyHash: generated.keyHash,
          });
        }

        await writeAudit(tx, {
          workspaceId: access.workspace.id,
          actorUserId: context.user.id,
          action: "agent.key_rotated",
          targetType: "agent",
          targetId: input.id,
          metadata: { keyPrefix: generated.keyPrefix },
        });
      });

      return { apiKey: generated.key };
    }),

  revokeKey: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        id: z.string().uuid(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canManageAgents,
      );
      await requireAgent(access.workspace.id, input.id);
      const revokedAt = new Date();
      const [updated] = await db
        .update(agentKeys)
        .set({ revokedAt })
        .where(
          and(
            eq(agentKeys.agentId, input.id),
            eq(agentKeys.workspaceId, access.workspace.id),
          ),
        )
        .returning();
      if (!updated) {
        throw new ORPCError("NOT_FOUND", { message: "Agent key not found" });
      }
      await writeAudit(db, {
        workspaceId: access.workspace.id,
        actorUserId: context.user.id,
        action: "agent.key_revoked",
        targetType: "agent",
        targetId: input.id,
        metadata: { keyPrefix: updated.keyPrefix },
      });
      return { success: true, revokedAt };
    }),
};
