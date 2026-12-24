import { ORPCError } from "@orpc/server";
import { and, asc, count, desc, eq, max } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import {
  evalCases,
  evalGraderEnum,
  evalResults,
  evalRuns,
  evalSuites,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit/write";
import {
  canManageEvals,
  requireWorkspaceAccess,
  requireWorkspaceRole,
} from "@/lib/authz/workspace";
import { isUniqueViolation } from "@/lib/db/errors";
import {
  executeEvalSuite,
  releaseEvalSlot,
  tryAcquireEvalSlot,
} from "@/lib/eval/runner";
import { LIMITS } from "@/lib/limits";

import { protectedProcedure } from "../procedure";

const workspaceSlugSchema = z.string().min(1).max(LIMITS.name);
const suiteNameSchema = z.string().trim().min(1).max(LIMITS.name);
const suiteDescriptionSchema = z
  .string()
  .max(LIMITS.description)
  .nullable()
  .optional();
const systemPromptSchema = z.string().max(LIMITS.systemPrompt);
const graderSchema = z.enum(evalGraderEnum.enumValues);
const graderConfigSchema = z.record(z.string(), z.unknown());
const evalTextSchema = z.string().max(LIMITS.evalText);
const caseNameSchema = z.string().trim().min(1).max(LIMITS.name);

const suiteSelect = {
  id: evalSuites.id,
  workspaceId: evalSuites.workspaceId,
  name: evalSuites.name,
  description: evalSuites.description,
  systemPrompt: evalSuites.systemPrompt,
  createdAt: evalSuites.createdAt,
  updatedAt: evalSuites.updatedAt,
} as const;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const conflictError = (): ORPCError<"CONFLICT", undefined> =>
  new ORPCError("CONFLICT", {
    message: "An eval suite with this name already exists",
  });

const requireSuite = async (
  workspaceId: string,
  suiteId: string,
): Promise<typeof evalSuites.$inferSelect> => {
  const [suite] = await db
    .select()
    .from(evalSuites)
    .where(
      and(eq(evalSuites.id, suiteId), eq(evalSuites.workspaceId, workspaceId)),
    )
    .limit(1);
  if (!suite) {
    throw new ORPCError("NOT_FOUND", { message: "Eval suite not found" });
  }
  return suite;
};

const writeCaseOrder = async (
  tx: Tx,
  suiteId: string,
  orderedIds: string[],
): Promise<void> => {
  for (const [index, caseId] of orderedIds.entries()) {
    await tx
      .update(evalCases)
      .set({ position: -(index + 1) })
      .where(and(eq(evalCases.id, caseId), eq(evalCases.suiteId, suiteId)));
  }
  for (const [index, caseId] of orderedIds.entries()) {
    await tx
      .update(evalCases)
      .set({ position: index + 1 })
      .where(and(eq(evalCases.id, caseId), eq(evalCases.suiteId, suiteId)));
  }
};

export const evalRouter = {
  list: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        page: z.number().int().positive().default(1),
        limit: z.number().int().positive().max(LIMITS.pageMax).default(20),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      const offset = (input.page - 1) * input.limit;
      const [rows, [{ total }]] = await Promise.all([
        db
          .select({ ...suiteSelect, caseCount: count(evalCases.id) })
          .from(evalSuites)
          .leftJoin(evalCases, eq(evalCases.suiteId, evalSuites.id))
          .where(eq(evalSuites.workspaceId, access.workspace.id))
          .groupBy(evalSuites.id)
          .orderBy(desc(evalSuites.updatedAt))
          .limit(input.limit)
          .offset(offset),
        db
          .select({ total: count() })
          .from(evalSuites)
          .where(eq(evalSuites.workspaceId, access.workspace.id)),
      ]);

      return {
        data: rows.map((row) => ({
          ...row,
          caseCount: Number(row.caseCount),
        })),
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
      const suite = await requireSuite(access.workspace.id, input.id);
      const [cases, baseline] = await Promise.all([
        db
          .select()
          .from(evalCases)
          .where(eq(evalCases.suiteId, suite.id))
          .orderBy(asc(evalCases.position)),
        db
          .select()
          .from(evalRuns)
          .where(
            and(eq(evalRuns.suiteId, suite.id), eq(evalRuns.isBaseline, true)),
          )
          .limit(1),
      ]);
      return {
        ...suite,
        cases,
        baseline: baseline[0] ?? null,
      };
    }),

  create: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        name: suiteNameSchema,
        description: suiteDescriptionSchema,
        systemPrompt: systemPromptSchema.optional().default(""),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canManageEvals,
      );
      let created: typeof evalSuites.$inferSelect;
      try {
        const [row] = await db
          .insert(evalSuites)
          .values({
            workspaceId: access.workspace.id,
            name: input.name,
            description: input.description ?? null,
            systemPrompt: input.systemPrompt,
          })
          .returning();
        if (!row) {
          throw new Error("Failed to create eval suite");
        }
        created = row;
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw conflictError();
        }
        throw error;
      }
      await writeAudit(db, {
        workspaceId: access.workspace.id,
        actorUserId: context.user.id,
        action: "eval.created",
        targetType: "eval_suite",
        targetId: created.id,
        metadata: { name: created.name },
      });
      return created;
    }),

  update: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        id: z.string().uuid(),
        name: suiteNameSchema.optional(),
        description: suiteDescriptionSchema,
        systemPrompt: systemPromptSchema.optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canManageEvals,
      );
      await requireSuite(access.workspace.id, input.id);
      const patch: {
        name?: string;
        description?: string | null;
        systemPrompt?: string;
        updatedAt: Date;
      } = { updatedAt: new Date() };
      if (input.name !== undefined) patch.name = input.name;
      if (input.description !== undefined)
        patch.description = input.description;
      if (input.systemPrompt !== undefined)
        patch.systemPrompt = input.systemPrompt;

      let updated: typeof evalSuites.$inferSelect;
      try {
        const [row] = await db
          .update(evalSuites)
          .set(patch)
          .where(
            and(
              eq(evalSuites.id, input.id),
              eq(evalSuites.workspaceId, access.workspace.id),
            ),
          )
          .returning();
        if (!row) {
          throw new ORPCError("NOT_FOUND", { message: "Eval suite not found" });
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
        action: "eval.updated",
        targetType: "eval_suite",
        targetId: updated.id,
        metadata: { name: updated.name },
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
        canManageEvals,
      );
      const [deleted] = await db
        .delete(evalSuites)
        .where(
          and(
            eq(evalSuites.id, input.id),
            eq(evalSuites.workspaceId, access.workspace.id),
          ),
        )
        .returning();
      if (!deleted) {
        throw new ORPCError("NOT_FOUND", { message: "Eval suite not found" });
      }
      await writeAudit(db, {
        workspaceId: access.workspace.id,
        actorUserId: context.user.id,
        action: "eval.deleted",
        targetType: "eval_suite",
        targetId: deleted.id,
        metadata: { name: deleted.name },
      });
      return { success: true };
    }),

  cases: {
    upsert: protectedProcedure
      .input(
        z.object({
          workspaceSlug: workspaceSlugSchema,
          suiteId: z.string().uuid(),
          id: z.string().uuid().optional(),
          name: caseNameSchema,
          input: evalTextSchema,
          expected: evalTextSchema,
          grader: graderSchema,
          graderConfig: graderConfigSchema.optional().default({}),
        }),
      )
      .handler(async ({ input, context }) => {
        const access = await requireWorkspaceRole(
          context.user.id,
          input.workspaceSlug,
          canManageEvals,
        );
        const suite = await requireSuite(access.workspace.id, input.suiteId);

        if (input.id) {
          const [updated] = await db
            .update(evalCases)
            .set({
              name: input.name,
              input: input.input,
              expected: input.expected,
              grader: input.grader,
              graderConfig: input.graderConfig,
            })
            .where(
              and(eq(evalCases.id, input.id), eq(evalCases.suiteId, suite.id)),
            )
            .returning();
          if (!updated) {
            throw new ORPCError("NOT_FOUND", {
              message: "Eval case not found",
            });
          }
          await db
            .update(evalSuites)
            .set({ updatedAt: new Date() })
            .where(eq(evalSuites.id, suite.id));
          return updated;
        }

        const [stats] = await db
          .select({ total: count(), maxPosition: max(evalCases.position) })
          .from(evalCases)
          .where(eq(evalCases.suiteId, suite.id));
        if (Number(stats?.total ?? 0) >= 20) {
          throw new ORPCError("BAD_REQUEST", {
            message: "A suite can contain at most 20 cases",
          });
        }
        const [created] = await db
          .insert(evalCases)
          .values({
            suiteId: suite.id,
            name: input.name,
            input: input.input,
            expected: input.expected,
            grader: input.grader,
            graderConfig: input.graderConfig,
            position: Number(stats?.maxPosition ?? 0) + 1,
          })
          .returning();
        if (!created) {
          throw new Error("Failed to create eval case");
        }
        await db
          .update(evalSuites)
          .set({ updatedAt: new Date() })
          .where(eq(evalSuites.id, suite.id));
        return created;
      }),

    delete: protectedProcedure
      .input(
        z.object({
          workspaceSlug: workspaceSlugSchema,
          suiteId: z.string().uuid(),
          id: z.string().uuid(),
        }),
      )
      .handler(async ({ input, context }) => {
        const access = await requireWorkspaceRole(
          context.user.id,
          input.workspaceSlug,
          canManageEvals,
        );
        const suite = await requireSuite(access.workspace.id, input.suiteId);
        await db.transaction(async (tx) => {
          const [deleted] = await tx
            .delete(evalCases)
            .where(
              and(eq(evalCases.id, input.id), eq(evalCases.suiteId, suite.id)),
            )
            .returning();
          if (!deleted) {
            throw new ORPCError("NOT_FOUND", {
              message: "Eval case not found",
            });
          }
          const remaining = await tx
            .select({ id: evalCases.id })
            .from(evalCases)
            .where(eq(evalCases.suiteId, suite.id))
            .orderBy(asc(evalCases.position));
          await writeCaseOrder(
            tx,
            suite.id,
            remaining.map((row) => row.id),
          );
          await tx
            .update(evalSuites)
            .set({ updatedAt: new Date() })
            .where(eq(evalSuites.id, suite.id));
        });
        return { success: true };
      }),

    reorder: protectedProcedure
      .input(
        z.object({
          workspaceSlug: workspaceSlugSchema,
          suiteId: z.string().uuid(),
          caseIds: z.array(z.string().uuid()).min(1),
        }),
      )
      .handler(async ({ input, context }) => {
        const access = await requireWorkspaceRole(
          context.user.id,
          input.workspaceSlug,
          canManageEvals,
        );
        const suite = await requireSuite(access.workspace.id, input.suiteId);
        const existing = await db
          .select({ id: evalCases.id })
          .from(evalCases)
          .where(eq(evalCases.suiteId, suite.id));
        const existingIds = new Set(existing.map((row) => row.id));
        const requestedIds = new Set(input.caseIds);
        if (
          input.caseIds.length !== existingIds.size ||
          requestedIds.size !== input.caseIds.length ||
          input.caseIds.some((id) => !existingIds.has(id))
        ) {
          throw new ORPCError("BAD_REQUEST", {
            message:
              "caseIds must contain every case in the suite exactly once",
          });
        }
        await db.transaction(async (tx) => {
          await writeCaseOrder(tx, suite.id, input.caseIds);
          await tx
            .update(evalSuites)
            .set({ updatedAt: new Date() })
            .where(eq(evalSuites.id, suite.id));
        });
        return { success: true };
      }),
  },

  latestPassRate: protectedProcedure
    .input(z.object({ workspaceSlug: workspaceSlugSchema }))
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      const [row] = await db
        .select({ passCount: evalRuns.passCount, total: evalRuns.total })
        .from(evalRuns)
        .where(
          and(
            eq(evalRuns.workspaceId, access.workspace.id),
            eq(evalRuns.status, "completed"),
          ),
        )
        .orderBy(desc(evalRuns.finishedAt), desc(evalRuns.startedAt))
        .limit(1);
      if (!row || row.total <= 0) {
        return null;
      }
      return Math.round((row.passCount / row.total) * 1000) / 10;
    }),

  run: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        suiteId: z.string().uuid(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      const suite = await requireSuite(access.workspace.id, input.suiteId);
      const cases = await db
        .select()
        .from(evalCases)
        .where(eq(evalCases.suiteId, suite.id))
        .orderBy(asc(evalCases.position));
      if (cases.length === 0) {
        throw new ORPCError("suite_empty", {
          status: 400,
          message: "Suite has no cases to evaluate",
        });
      }
      if (!tryAcquireEvalSlot()) {
        throw new ORPCError("server_busy", {
          status: 429,
          message: "Server is busy running other evaluations",
        });
      }
      try {
        return await executeEvalSuite({
          workspaceId: access.workspace.id,
          suite,
          cases,
          actorUserId: context.user.id,
        });
      } finally {
        releaseEvalSlot();
      }
    }),

  runs: {
    listBySuite: protectedProcedure
      .input(
        z.object({
          workspaceSlug: workspaceSlugSchema,
          suiteId: z.string().uuid(),
          page: z.number().int().positive().default(1),
          limit: z.number().int().positive().max(LIMITS.pageMax).default(20),
        }),
      )
      .handler(async ({ input, context }) => {
        const access = await requireWorkspaceAccess(
          context.user.id,
          input.workspaceSlug,
        );
        const suite = await requireSuite(access.workspace.id, input.suiteId);
        const offset = (input.page - 1) * input.limit;
        const whereClause = and(
          eq(evalRuns.suiteId, suite.id),
          eq(evalRuns.workspaceId, access.workspace.id),
        );
        const [runs, [{ total }]] = await Promise.all([
          db
            .select()
            .from(evalRuns)
            .where(whereClause)
            .orderBy(desc(evalRuns.startedAt), desc(evalRuns.id))
            .limit(input.limit)
            .offset(offset),
          db.select({ total: count() }).from(evalRuns).where(whereClause),
        ]);
        return {
          data: runs,
          pagination: {
            page: input.page,
            limit: input.limit,
            total: Number(total),
          },
        };
      }),

    getRun: protectedProcedure
      .input(
        z.object({
          workspaceSlug: workspaceSlugSchema,
          evalRunId: z.string().uuid(),
        }),
      )
      .handler(async ({ input, context }) => {
        const access = await requireWorkspaceAccess(
          context.user.id,
          input.workspaceSlug,
        );
        const [run] = await db
          .select({
            id: evalRuns.id,
            workspaceId: evalRuns.workspaceId,
            suiteId: evalRuns.suiteId,
            provider: evalRuns.provider,
            model: evalRuns.model,
            systemPrompt: evalRuns.systemPrompt,
            status: evalRuns.status,
            passCount: evalRuns.passCount,
            failCount: evalRuns.failCount,
            total: evalRuns.total,
            isBaseline: evalRuns.isBaseline,
            error: evalRuns.error,
            startedAt: evalRuns.startedAt,
            finishedAt: evalRuns.finishedAt,
            suiteName: evalSuites.name,
          })
          .from(evalRuns)
          .innerJoin(evalSuites, eq(evalRuns.suiteId, evalSuites.id))
          .where(
            and(
              eq(evalRuns.id, input.evalRunId),
              eq(evalRuns.workspaceId, access.workspace.id),
            ),
          )
          .limit(1);
        if (!run) {
          throw new ORPCError("NOT_FOUND", { message: "Eval run not found" });
        }
        const [resultRows, baselineRows] = await Promise.all([
          db
            .select({ result: evalResults, casePosition: evalCases.position })
            .from(evalResults)
            .leftJoin(evalCases, eq(evalResults.caseId, evalCases.id))
            .where(eq(evalResults.evalRunId, run.id))
            .orderBy(asc(evalCases.position), asc(evalResults.id)),
          db
            .select()
            .from(evalRuns)
            .where(
              and(
                eq(evalRuns.suiteId, run.suiteId),
                eq(evalRuns.isBaseline, true),
              ),
            )
            .limit(1),
        ]);
        return {
          run,
          results: resultRows.map((row) => row.result),
          baseline: baselineRows[0] ?? null,
        };
      }),

    setBaseline: protectedProcedure
      .input(
        z.object({
          workspaceSlug: workspaceSlugSchema,
          evalRunId: z.string().uuid(),
        }),
      )
      .handler(async ({ input, context }) => {
        const access = await requireWorkspaceAccess(
          context.user.id,
          input.workspaceSlug,
        );
        const [run] = await db
          .select()
          .from(evalRuns)
          .where(
            and(
              eq(evalRuns.id, input.evalRunId),
              eq(evalRuns.workspaceId, access.workspace.id),
            ),
          )
          .limit(1);
        if (!run) {
          throw new ORPCError("NOT_FOUND", { message: "Eval run not found" });
        }
        if (run.status !== "completed") {
          throw new ORPCError("eval_run_not_completed", {
            status: 400,
            message: "Only completed eval runs can be set as the baseline",
          });
        }
        const updated = await db.transaction(async (tx) => {
          await tx
            .update(evalRuns)
            .set({ isBaseline: false })
            .where(
              and(
                eq(evalRuns.suiteId, run.suiteId),
                eq(evalRuns.isBaseline, true),
              ),
            );
          const [row] = await tx
            .update(evalRuns)
            .set({ isBaseline: true })
            .where(eq(evalRuns.id, run.id))
            .returning();
          if (!row) {
            throw new Error("Failed to set baseline");
          }
          await writeAudit(tx, {
            workspaceId: access.workspace.id,
            actorUserId: context.user.id,
            action: "eval.baseline_set",
            targetType: "eval_run",
            targetId: row.id,
            metadata: { suiteId: row.suiteId },
          });
          return row;
        });
        return updated;
      }),
  },
};
