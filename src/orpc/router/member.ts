import { ORPCError } from "@orpc/server";
import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import {
  user,
  workspaceInvites,
  workspaceMembers,
  workspaces,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit/write";
import {
  canManageMembers,
  canRemoveMember,
  requireWorkspaceAccess,
  requireWorkspaceRole,
} from "@/lib/authz/workspace";
import {
  buildInviteUrl,
  createInviteToken,
  hashInviteToken,
  INVITE_TTL_MS,
} from "@/lib/invites/token";
import { LIMITS } from "@/lib/limits";

import { protectedProcedure } from "../procedure";

const workspaceSlugSchema = z.string().min(1).max(LIMITS.name);
const inviteRoleSchema = z.enum(["admin", "member"]);

const invalidInvite = (): ORPCError<"UNPROCESSABLE_CONTENT", undefined> =>
  new ORPCError("UNPROCESSABLE_CONTENT", {
    message: "Invite is invalid, expired or already used",
  });

export const memberRouter = {
  list: protectedProcedure
    .input(z.object({ workspaceSlug: workspaceSlugSchema }))
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      const rows = await db
        .select({
          userId: workspaceMembers.userId,
          role: workspaceMembers.role,
          createdAt: workspaceMembers.createdAt,
          name: user.name,
          email: user.email,
        })
        .from(workspaceMembers)
        .innerJoin(user, eq(workspaceMembers.userId, user.id))
        .where(eq(workspaceMembers.workspaceId, access.workspace.id))
        .orderBy(asc(workspaceMembers.createdAt));
      return rows;
    }),

  remove: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        userId: z.string().uuid(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canManageMembers,
      );
      const [target] = await db
        .select()
        .from(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.workspaceId, access.workspace.id),
            eq(workspaceMembers.userId, input.userId),
          ),
        )
        .limit(1);

      if (!target) {
        throw new ORPCError("NOT_FOUND", { message: "Member not found" });
      }
      if (!canRemoveMember(access.role, target.role)) {
        throw new ORPCError("FORBIDDEN", {
          message: "You do not have permission to remove this member",
        });
      }

      await db
        .delete(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.workspaceId, access.workspace.id),
            eq(workspaceMembers.userId, input.userId),
          ),
        );

      const [removedUser] = await db
        .select({ email: user.email })
        .from(user)
        .where(eq(user.id, input.userId))
        .limit(1);

      await writeAudit(db, {
        workspaceId: access.workspace.id,
        actorUserId: context.user.id,
        action: "member.removed",
        targetType: "user",
        targetId: input.userId,
        metadata: {
          role: target.role,
          email: removedUser?.email ?? null,
        },
      });

      return { success: true };
    }),

  invite: {
    create: protectedProcedure
      .input(
        z.object({
          workspaceSlug: workspaceSlugSchema,
          role: inviteRoleSchema.default("member"),
        }),
      )
      .handler(async ({ input, context }) => {
        const access = await requireWorkspaceRole(
          context.user.id,
          input.workspaceSlug,
          canManageMembers,
        );
        const { token, tokenHash } = createInviteToken();
        const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
        const [invite] = await db
          .insert(workspaceInvites)
          .values({
            workspaceId: access.workspace.id,
            tokenHash,
            role: input.role,
            createdBy: context.user.id,
            expiresAt,
          })
          .returning();
        if (!invite) {
          throw new ORPCError("INTERNAL_SERVER_ERROR", {
            message: "Failed to create invite",
          });
        }
        await writeAudit(db, {
          workspaceId: access.workspace.id,
          actorUserId: context.user.id,
          action: "invite.created",
          targetType: "invite",
          targetId: invite.id,
          metadata: { role: invite.role, expiresAt: invite.expiresAt },
        });
        return {
          id: invite.id,
          token,
          url: buildInviteUrl(token),
          role: invite.role === "admin" ? ("admin" as const) : ("member" as const),
          expiresAt: invite.expiresAt,
          createdAt: invite.createdAt,
        };
      }),

    list: protectedProcedure
      .input(z.object({ workspaceSlug: workspaceSlugSchema }))
      .handler(async ({ input, context }) => {
        const access = await requireWorkspaceAccess(
          context.user.id,
          input.workspaceSlug,
        );
        const rows = await db
          .select({
            id: workspaceInvites.id,
            role: workspaceInvites.role,
            expiresAt: workspaceInvites.expiresAt,
            createdAt: workspaceInvites.createdAt,
            creatorName: user.name,
            creatorEmail: user.email,
          })
          .from(workspaceInvites)
          .innerJoin(user, eq(workspaceInvites.createdBy, user.id))
          .where(
            and(
              eq(workspaceInvites.workspaceId, access.workspace.id),
              isNull(workspaceInvites.acceptedAt),
            ),
          )
          .orderBy(desc(workspaceInvites.createdAt));
        const now = Date.now();
        return rows.map((row) => ({
          ...row,
          role: row.role === "admin" ? ("admin" as const) : ("member" as const),
          expired: row.expiresAt.getTime() <= now,
        }));
      }),

    revoke: protectedProcedure
      .input(
        z.object({
          workspaceSlug: workspaceSlugSchema,
          inviteId: z.string().uuid(),
        }),
      )
      .handler(async ({ input, context }) => {
        const access = await requireWorkspaceRole(
          context.user.id,
          input.workspaceSlug,
          canManageMembers,
        );
        const [deleted] = await db
          .delete(workspaceInvites)
          .where(
            and(
              eq(workspaceInvites.id, input.inviteId),
              eq(workspaceInvites.workspaceId, access.workspace.id),
            ),
          )
          .returning();
        if (!deleted) {
          throw new ORPCError("NOT_FOUND", { message: "Invite not found" });
        }
        await writeAudit(db, {
          workspaceId: access.workspace.id,
          actorUserId: context.user.id,
          action: "invite.revoked",
          targetType: "invite",
          targetId: deleted.id,
          metadata: { role: deleted.role },
        });
        return { success: true };
      }),

    preview: protectedProcedure
      .input(z.object({ token: z.string().min(1).max(200) }))
      .handler(async ({ input }) => {
        const tokenHash = hashInviteToken(input.token);
        const [row] = await db
          .select({
            id: workspaceInvites.id,
            role: workspaceInvites.role,
            expiresAt: workspaceInvites.expiresAt,
            acceptedAt: workspaceInvites.acceptedAt,
            workspaceName: workspaces.name,
            workspaceSlug: workspaces.slug,
          })
          .from(workspaceInvites)
          .innerJoin(
            workspaces,
            eq(workspaceInvites.workspaceId, workspaces.id),
          )
          .where(eq(workspaceInvites.tokenHash, tokenHash))
          .limit(1);

        if (
          !row ||
          row.acceptedAt !== null ||
          row.expiresAt.getTime() <= Date.now()
        ) {
          throw invalidInvite();
        }

        return {
          workspaceName: row.workspaceName,
          workspaceSlug: row.workspaceSlug,
          role: row.role === "admin" ? ("admin" as const) : ("member" as const),
          expiresAt: row.expiresAt,
        };
      }),

    accept: protectedProcedure
      .input(z.object({ token: z.string().min(1).max(200) }))
      .handler(async ({ input, context }) => {
        const tokenHash = hashInviteToken(input.token);
        const result = await db.transaction(async (tx) => {
          const [invite] = await tx
            .select()
            .from(workspaceInvites)
            .where(eq(workspaceInvites.tokenHash, tokenHash))
            .limit(1);

          if (
            !invite ||
            invite.acceptedAt !== null ||
            invite.expiresAt.getTime() <= Date.now()
          ) {
            throw invalidInvite();
          }

          const now = new Date();
          const [claimed] = await tx
            .update(workspaceInvites)
            .set({ acceptedAt: now, acceptedBy: context.user.id })
            .where(
              and(
                eq(workspaceInvites.id, invite.id),
                isNull(workspaceInvites.acceptedAt),
                gt(workspaceInvites.expiresAt, now),
              ),
            )
            .returning();

          if (!claimed) {
            throw invalidInvite();
          }

          const [existing] = await tx
            .select({ role: workspaceMembers.role })
            .from(workspaceMembers)
            .where(
              and(
                eq(workspaceMembers.workspaceId, invite.workspaceId),
                eq(workspaceMembers.userId, context.user.id),
              ),
            )
            .limit(1);

          if (!existing) {
            await tx
              .insert(workspaceMembers)
              .values({
                workspaceId: invite.workspaceId,
                userId: context.user.id,
                role: invite.role,
              })
              .onConflictDoNothing();
          }

          const [membership] = await tx
            .select({ role: workspaceMembers.role })
            .from(workspaceMembers)
            .where(
              and(
                eq(workspaceMembers.workspaceId, invite.workspaceId),
                eq(workspaceMembers.userId, context.user.id),
              ),
            )
            .limit(1);

          const [workspace] = await tx
            .select()
            .from(workspaces)
            .where(eq(workspaces.id, invite.workspaceId))
            .limit(1);

          if (!workspace || !membership) {
            throw invalidInvite();
          }

          await writeAudit(tx, {
            workspaceId: invite.workspaceId,
            actorUserId: context.user.id,
            action: "invite.accepted",
            targetType: "invite",
            targetId: invite.id,
            metadata: { role: membership.role },
          });

          return {
            workspaceId: workspace.id,
            slug: workspace.slug,
            name: workspace.name,
            role: membership.role,
          };
        });

        return result;
      }),
  },
};
