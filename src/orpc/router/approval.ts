import { ORPCError } from "@orpc/server";
import { and, asc, count, desc, eq, inArray, type SQL } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { agents, approvals, runs, user } from "@/db/schema";
import { sweepExpiredApprovals } from "@/lib/approvals/expiry";
import { writeAudit } from "@/lib/audit/write";
import {
  canDecideApprovals,
  requireWorkspaceAccess,
  requireWorkspaceRole,
} from "@/lib/authz/workspace";
import { LIMITS } from "@/lib/limits";

import { protectedProcedure } from "../procedure";

const workspaceSlugSchema = z.string().min(1).max(LIMITS.name);
const approvalStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "expired",
]);

const approvalSelect = {
  id: approvals.id,
  workspaceId: approvals.workspaceId,
  runId: approvals.runId,
  toolName: approvals.toolName,
  arguments: approvals.arguments,
  summary: approvals.summary,
  status: approvals.status,
  requestedAt: approvals.requestedAt,
  expiresAt: approvals.expiresAt,
  decidedAt: approvals.decidedAt,
  decidedBy: approvals.decidedBy,
  decisionReason: approvals.decisionReason,
  deciderName: user.name,
  deciderEmail: user.email,
  runExternalId: runs.externalId,
  agentName: agents.name,
} as const;

const baseApprovalQuery = () =>
  db
    .select(approvalSelect)
    .from(approvals)
    .innerJoin(runs, eq(approvals.runId, runs.id))
    .innerJoin(agents, eq(runs.agentId, agents.id))
    .leftJoin(user, eq(approvals.decidedBy, user.id));

export const approvalRouter = {
  list: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        page: z.number().int().positive().default(1),
        limit: z.number().int().positive().max(LIMITS.pageMax).default(20),
        status: approvalStatusSchema.optional(),
        history: z.boolean().optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      await sweepExpiredApprovals(access.workspace.id);

      const status = input.status ?? (input.history ? null : "pending");
      const conditions: SQL[] = [
        eq(approvals.workspaceId, access.workspace.id),
      ];
      if (status) {
        conditions.push(eq(approvals.status, status));
      } else {
        conditions.push(
          inArray(approvals.status, ["approved", "rejected", "expired"]),
        );
      }
      const whereClause = and(...conditions);
      const offset = (input.page - 1) * input.limit;
      const orderBy =
        status === "pending"
          ? [asc(approvals.requestedAt), asc(approvals.id)]
          : [desc(approvals.requestedAt), desc(approvals.id)];

      const [rows, [{ total }]] = await Promise.all([
        baseApprovalQuery()
          .where(whereClause)
          .orderBy(...orderBy)
          .limit(input.limit)
          .offset(offset),
        db.select({ total: count() }).from(approvals).where(whereClause),
      ]);

      return {
        data: rows,
        pagination: {
          page: input.page,
          limit: input.limit,
          total: Number(total),
        },
      };
    }),

  pendingCount: protectedProcedure
    .input(z.object({ workspaceSlug: workspaceSlugSchema }))
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      await sweepExpiredApprovals(access.workspace.id);
      const [row] = await db
        .select({ total: count() })
        .from(approvals)
        .where(
          and(
            eq(approvals.workspaceId, access.workspace.id),
            eq(approvals.status, "pending"),
          ),
        );
      return Number(row?.total ?? 0);
    }),

  get: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        id: z.string().uuid(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      await sweepExpiredApprovals(access.workspace.id);
      const [row] = await baseApprovalQuery()
        .where(
          and(
            eq(approvals.id, input.id),
            eq(approvals.workspaceId, access.workspace.id),
          ),
        )
        .limit(1);
      if (!row) {
        throw new ORPCError("NOT_FOUND", { message: "Approval not found" });
      }
      return row;
    }),

  decide: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        id: z.string().uuid(),
        decision: z.enum(["approved", "rejected"]),
        reason: z.string().trim().max(LIMITS.reason).optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canDecideApprovals,
      );
      await sweepExpiredApprovals(access.workspace.id);

      const [existing] = await db
        .select({
          id: approvals.id,
          runId: approvals.runId,
          toolName: approvals.toolName,
        })
        .from(approvals)
        .where(
          and(
            eq(approvals.id, input.id),
            eq(approvals.workspaceId, access.workspace.id),
          ),
        )
        .limit(1);

      if (!existing) {
        throw new ORPCError("NOT_FOUND", { message: "Approval not found" });
      }

      const reason =
        input.reason && input.reason.length > 0 ? input.reason : null;
      const decidedAt = new Date();
      const [updated] = await db
        .update(approvals)
        .set({
          status: input.decision,
          decidedAt,
          decidedBy: context.user.id,
          decisionReason: reason,
        })
        .where(
          and(
            eq(approvals.id, input.id),
            eq(approvals.workspaceId, access.workspace.id),
            eq(approvals.status, "pending"),
          ),
        )
        .returning();

      if (!updated) {
        throw new ORPCError("approval_not_pending", {
          status: 409,
          message: "Approval is no longer pending",
        });
      }

      await writeAudit(db, {
        workspaceId: access.workspace.id,
        actorUserId: context.user.id,
        action:
          input.decision === "approved"
            ? "approval.approved"
            : "approval.rejected",
        targetType: "approval",
        targetId: updated.id,
        metadata: {
          runId: updated.runId,
          toolName: updated.toolName,
          reason,
        },
      });

      return updated;
    }),
};
