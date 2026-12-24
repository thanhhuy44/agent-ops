import { ORPCError } from "@orpc/server";
import { and, asc, count, desc, eq, gte, ilike, type SQL } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { agents, approvals, runEvents, runs } from "@/db/schema";
import { sweepExpiredApprovals } from "@/lib/approvals/expiry";
import { requireWorkspaceAccess } from "@/lib/authz/workspace";
import { LIMITS } from "@/lib/limits";

import { protectedProcedure } from "../procedure";

const workspaceSlugSchema = z.string().min(1).max(LIMITS.name);
const runStatusSchema = z.enum(["running", "succeeded", "failed"]);

const runListSelect = {
  id: runs.id,
  workspaceId: runs.workspaceId,
  agentId: runs.agentId,
  externalId: runs.externalId,
  status: runs.status,
  input: runs.input,
  output: runs.output,
  error: runs.error,
  metadata: runs.metadata,
  inputTokens: runs.inputTokens,
  outputTokens: runs.outputTokens,
  costMicroUsd: runs.costMicroUsd,
  startedAt: runs.startedAt,
  finishedAt: runs.finishedAt,
  agentName: agents.name,
} as const;

export const runRouter = {
  list: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        page: z.number().int().positive().default(1),
        limit: z.number().int().positive().max(LIMITS.pageMax).default(20),
        status: runStatusSchema.optional(),
        agentId: z.string().uuid().optional(),
        search: z.string().max(LIMITS.externalId).optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      const conditions: SQL[] = [eq(runs.workspaceId, access.workspace.id)];
      if (input.status) {
        conditions.push(eq(runs.status, input.status));
      }
      if (input.agentId) {
        conditions.push(eq(runs.agentId, input.agentId));
      }
      const search = input.search?.trim();
      if (search) {
        conditions.push(ilike(runs.externalId, `%${search}%`));
      }
      const whereClause = and(...conditions);
      const offset = (input.page - 1) * input.limit;

      const [rows, [{ total }]] = await Promise.all([
        db
          .select(runListSelect)
          .from(runs)
          .innerJoin(agents, eq(runs.agentId, agents.id))
          .where(whereClause)
          .orderBy(desc(runs.startedAt), desc(runs.id))
          .limit(input.limit)
          .offset(offset),
        db.select({ total: count() }).from(runs).where(whereClause),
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
      const [run] = await db
        .select(runListSelect)
        .from(runs)
        .innerJoin(agents, eq(runs.agentId, agents.id))
        .where(
          and(eq(runs.id, input.id), eq(runs.workspaceId, access.workspace.id)),
        )
        .limit(1);

      if (!run) {
        throw new ORPCError("NOT_FOUND", { message: "Run not found" });
      }

      await sweepExpiredApprovals(access.workspace.id);

      const [events, pendingApprovals] = await Promise.all([
        db
          .select()
          .from(runEvents)
          .where(eq(runEvents.runId, run.id))
          .orderBy(asc(runEvents.createdAt), asc(runEvents.id)),
        db
          .select({
            id: approvals.id,
            runId: approvals.runId,
            toolName: approvals.toolName,
            arguments: approvals.arguments,
            summary: approvals.summary,
            status: approvals.status,
            requestedAt: approvals.requestedAt,
            expiresAt: approvals.expiresAt,
          })
          .from(approvals)
          .where(
            and(
              eq(approvals.runId, run.id),
              eq(approvals.workspaceId, access.workspace.id),
              eq(approvals.status, "pending"),
            ),
          )
          .orderBy(asc(approvals.requestedAt)),
      ]);

      return {
        ...run,
        events,
        pendingApprovals,
      };
    }),

  stats: protectedProcedure
    .input(z.object({ workspaceSlug: workspaceSlugSchema }))
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const [runningRows, failedRows] = await Promise.all([
        db
          .select({ total: count() })
          .from(runs)
          .where(
            and(
              eq(runs.workspaceId, access.workspace.id),
              eq(runs.status, "running"),
            ),
          ),
        db
          .select({ total: count() })
          .from(runs)
          .where(
            and(
              eq(runs.workspaceId, access.workspace.id),
              eq(runs.status, "failed"),
              gte(runs.finishedAt, since),
            ),
          ),
      ]);

      return {
        runningCount: Number(runningRows[0]?.total ?? 0),
        failed24hCount: Number(failedRows[0]?.total ?? 0),
      };
    }),
};
