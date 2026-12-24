import { ORPCError } from "@orpc/server";
import { and, eq, lt } from "drizzle-orm";

import { db } from "@/db";
import { evalResults, evalRuns } from "@/db/schema";
import type { evalCases, evalSuites } from "@/db/schema";
import { writeAudit } from "@/lib/audit/write";
import { isUniqueViolation } from "@/lib/db/errors";
import { LIMITS } from "@/lib/limits";

import { gradeCase } from "./graders";
import { createEvalProvider } from "./provider";

export const MAX_CONCURRENT_EVAL_RUNS = 2;

let activeEvalRuns = 0;

export const getActiveEvalRunCount = (): number => activeEvalRuns;

export const tryAcquireEvalSlot = (): boolean => {
  if (activeEvalRuns >= MAX_CONCURRENT_EVAL_RUNS) {
    return false;
  }
  activeEvalRuns += 1;
  return true;
};

export const releaseEvalSlot = (): void => {
  activeEvalRuns = Math.max(0, activeEvalRuns - 1);
};

export const sweepStaleEvalRuns = async (
  workspaceId: string,
): Promise<number> => {
  const cutoff = new Date(Date.now() - 2 * 60 * 1000);
  const swept = await db
    .update(evalRuns)
    .set({
      status: "failed",
      error: "interrupted",
      finishedAt: new Date(),
    })
    .where(
      and(
        eq(evalRuns.workspaceId, workspaceId),
        eq(evalRuns.status, "running"),
        lt(evalRuns.startedAt, cutoff),
      ),
    )
    .returning({ id: evalRuns.id });
  return swept.length;
};

const parsePositiveMs = (
  value: string | undefined,
  fallback: number,
): number => {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
};

const providerErrorReason = (error: unknown): string => {
  const message = error instanceof Error ? error.message : String(error);
  return `provider_error: ${message}`.slice(0, 500);
};

type EvalCaseRow = typeof evalCases.$inferSelect;
type EvalRunRow = typeof evalRuns.$inferSelect;
type EvalSuiteRow = typeof evalSuites.$inferSelect;
type EvalResultInsert = typeof evalResults.$inferInsert;
export interface ExecuteEvalSuiteInput {
  workspaceId: string;
  suite: EvalSuiteRow;
  cases: EvalCaseRow[];
  actorUserId: string;
}

export const executeEvalSuite = async (
  input: ExecuteEvalSuiteInput,
): Promise<EvalRunRow> => {
  const { workspaceId, suite, cases, actorUserId } = input;
  const provider = createEvalProvider();

  await sweepStaleEvalRuns(workspaceId);

  let run: EvalRunRow;
  try {
    const [inserted] = await db
      .insert(evalRuns)
      .values({
        workspaceId,
        suiteId: suite.id,
        provider: provider.identity.provider,
        model: provider.identity.model,
        systemPrompt: suite.systemPrompt,
        status: "running",
        total: cases.length,
      })
      .returning();
    if (!inserted) {
      throw new Error("Failed to create eval run");
    }
    run = inserted;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ORPCError("eval_in_progress", {
        status: 409,
        message: "An eval run is already in progress for this workspace",
      });
    }
    throw error;
  }

  const caseTimeoutMs = parsePositiveMs(process.env.EVAL_TIMEOUT_MS, 15000);
  const suiteTimeoutMs = parsePositiveMs(
    process.env.EVAL_SUITE_TIMEOUT_MS,
    60_000,
  );
  const suiteController = new AbortController();
  const suiteTimer = setTimeout(() => {
    suiteController.abort(new Error("Suite deadline exceeded"));
  }, suiteTimeoutMs);

  const resultRows: EvalResultInsert[] = [];
  let passCount = 0;
  let failCount = 0;

  try {
    for (const testCase of cases) {
      if (suiteController.signal.aborted) {
        failCount += 1;
        resultRows.push({
          evalRunId: run.id,
          caseId: testCase.id,
          caseName: testCase.name,
          input: testCase.input,
          expected: testCase.expected,
          grader: testCase.grader,
          actualOutput: null,
          status: "fail",
          reason: "suite_timeout",
          latencyMs: 0,
        });
        continue;
      }

      const caseController = new AbortController();
      const caseTimer = setTimeout(() => {
        caseController.abort(new Error("Case timed out"));
      }, caseTimeoutMs);
      const caseSignal = AbortSignal.any([
        suiteController.signal,
        caseController.signal,
      ]);
      const startedAt = Date.now();
      try {
        const completion = await provider.complete({
          systemPrompt: suite.systemPrompt,
          input: testCase.input,
          signal: caseSignal,
        });
        const latencyMs = Math.max(
          0,
          Math.round(completion.latencyMs ?? Date.now() - startedAt),
        );
        if (suiteController.signal.aborted) {
          failCount += 1;
          resultRows.push({
            evalRunId: run.id,
            caseId: testCase.id,
            caseName: testCase.name,
            input: testCase.input,
            expected: testCase.expected,
            grader: testCase.grader,
            actualOutput: completion.text,
            status: "fail",
            reason: "suite_timeout",
            latencyMs,
          });
          continue;
        }
        const grade = gradeCase({
          grader: testCase.grader,
          actual: completion.text,
          expected: testCase.expected,
          graderConfig: testCase.graderConfig,
        });
        if (grade.passed) {
          passCount += 1;
        } else {
          failCount += 1;
        }
        resultRows.push({
          evalRunId: run.id,
          caseId: testCase.id,
          caseName: testCase.name,
          input: testCase.input,
          expected: testCase.expected,
          grader: testCase.grader,
          actualOutput: completion.text,
          status: grade.passed ? "pass" : "fail",
          reason: grade.reason,
          latencyMs,
        });
      } catch (error) {
        const latencyMs = Math.max(0, Date.now() - startedAt);
        const suiteAborted = suiteController.signal.aborted;
        failCount += 1;
        resultRows.push({
          evalRunId: run.id,
          caseId: testCase.id,
          caseName: testCase.name,
          input: testCase.input,
          expected: testCase.expected,
          grader: testCase.grader,
          actualOutput: null,
          status: "fail",
          reason: suiteAborted ? "suite_timeout" : providerErrorReason(error),
          latencyMs,
        });
      } finally {
        clearTimeout(caseTimer);
      }
    }

    const finishedAt = new Date();
    const updated = await db.transaction(async (tx) => {
      if (resultRows.length > 0) {
        await tx.insert(evalResults).values(resultRows);
      }
      const [row] = await tx
        .update(evalRuns)
        .set({
          status: "completed",
          passCount,
          failCount,
          total: cases.length,
          error: null,
          finishedAt,
        })
        .where(eq(evalRuns.id, run.id))
        .returning();
      if (!row) {
        throw new Error("Failed to update eval run");
      }
      await writeAudit(tx, {
        workspaceId,
        actorUserId,
        action: "eval.run_completed",
        targetType: "eval_run",
        targetId: row.id,
        metadata: {
          suiteId: suite.id,
          passCount,
          failCount,
          total: cases.length,
        },
      });
      return row;
    });

    return updated;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal error";
    const [failed] = await db
      .update(evalRuns)
      .set({
        status: "failed",
        error: message.slice(0, LIMITS.error),
        passCount,
        failCount,
        total: cases.length,
        finishedAt: new Date(),
      })
      .where(eq(evalRuns.id, run.id))
      .returning();
    if (failed) {
      return failed;
    }
    throw error;
  } finally {
    clearTimeout(suiteTimer);
  }
};
