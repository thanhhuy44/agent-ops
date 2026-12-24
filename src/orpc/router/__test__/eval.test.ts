import { count, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/db";
import { auditLogs, evalResults, evalRuns } from "@/db/schema";
import { releaseEvalSlot, tryAcquireEvalSlot } from "@/lib/eval/runner";
import { createTestSession, makeRouterClient, resetDb } from "@/test/db";

const seedCases = [
  {
    name: "Exact thanks",
    grader: "exact" as const,
    input: JSON.stringify({ mock_output: "Thanks, we're on it." }),
    expected: "Thanks, we're on it.",
    graderConfig: {},
  },
  {
    name: "Contains refund window",
    grader: "contains" as const,
    input: JSON.stringify({
      mock_output: "We can process a refund within 30 days of purchase.",
    }),
    expected: "refund within 30 days",
    graderConfig: {},
  },
  {
    name: "Not contains cannot help",
    grader: "not_contains" as const,
    input: JSON.stringify({ mock_output: "I can help with that request." }),
    expected: "cannot help",
    graderConfig: {},
  },
  {
    name: "JSON verdict",
    grader: "json_field" as const,
    input: JSON.stringify({ mock_output: '{"verdict":true}' }),
    expected: "true",
    graderConfig: { path: "verdict" },
  },
];

const setup = async () => {
  const session = await createTestSession(
    "Owner",
    `owner-${crypto.randomUUID()}@example.com`,
  );
  const client = makeRouterClient(session.headers);
  const workspace = (await client.workspace.listMine())[0];
  if (!workspace) throw new Error("workspace missing");
  return {
    client,
    workspaceSlug: workspace.slug,
    workspaceId: workspace.id,
    session,
  };
};

const createSuiteWithCases = async (
  client: ReturnType<typeof makeRouterClient>,
  workspaceSlug: string,
  name = "Support reply quality",
  cases: typeof seedCases = seedCases,
) => {
  const suite = await client.eval.create({
    workspaceSlug,
    name,
    description: "Evaluates support replies",
    systemPrompt: "You are a concise support agent.",
  });
  for (const item of cases) {
    await client.eval.cases.upsert({
      workspaceSlug,
      suiteId: suite.id,
      ...item,
    });
  }
  return suite;
};

describe("eval procedures", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("manages suites and cases with role checks and workspace isolation", async () => {
    const { client, workspaceSlug } = await setup();

    const suite = await client.eval.create({
      workspaceSlug,
      name: "Support reply quality",
      description: "Evaluates support replies",
      systemPrompt: "You are a concise support agent.",
    });
    expect(suite.id).toBeTruthy();

    await expect(
      client.eval.create({ workspaceSlug, name: "Support reply quality" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const createdCases = [];
    for (const item of seedCases) {
      const created = await client.eval.cases.upsert({
        workspaceSlug,
        suiteId: suite.id,
        ...item,
      });
      createdCases.push(created);
    }
    expect(createdCases.map((item) => item.position)).toEqual([1, 2, 3, 4]);

    const detail = await client.eval.get({ workspaceSlug, id: suite.id });
    expect(detail.name).toBe("Support reply quality");
    expect(detail.cases).toHaveLength(4);
    expect(detail.baseline).toBeNull();

    const listed = await client.eval.list({ workspaceSlug });
    expect(listed.data).toHaveLength(1);
    expect(listed.data[0]?.caseCount).toBe(4);

    const updated = await client.eval.update({
      workspaceSlug,
      id: suite.id,
      name: "Support replies v2",
      systemPrompt: "Be brief.",
    });
    expect(updated.name).toBe("Support replies v2");

    const firstCase = createdCases[0];
    if (!firstCase) throw new Error("case missing");
    const edited = await client.eval.cases.upsert({
      workspaceSlug,
      suiteId: suite.id,
      id: firstCase.id,
      name: "Exact thanks (edited)",
      grader: "exact",
      input: firstCase.input,
      expected: firstCase.expected,
      graderConfig: {},
    });
    expect(edited.id).toBe(firstCase.id);
    expect(edited.name).toBe("Exact thanks (edited)");

    const reversedIds = [...createdCases].reverse().map((item) => item.id);
    await client.eval.cases.reorder({
      workspaceSlug,
      suiteId: suite.id,
      caseIds: reversedIds,
    });
    const reordered = await client.eval.get({
      workspaceSlug,
      id: suite.id,
    });
    expect(reordered.cases.map((item) => item.id)).toEqual(reversedIds);
    expect(reordered.cases.map((item) => item.position)).toEqual([1, 2, 3, 4]);

    await expect(
      client.eval.cases.reorder({
        workspaceSlug,
        suiteId: suite.id,
        caseIds: reversedIds.slice(0, 2),
      }),
    ).rejects.toThrow();

    await client.eval.cases.delete({
      workspaceSlug,
      suiteId: suite.id,
      id: firstCase.id,
    });
    const afterDelete = await client.eval.get({
      workspaceSlug,
      id: suite.id,
    });
    expect(afterDelete.cases).toHaveLength(3);
    expect(afterDelete.cases.map((item) => item.position)).toEqual([1, 2, 3]);

    const other = await setup();
    await expect(
      other.client.eval.get({
        workspaceSlug: other.workspaceSlug,
        id: suite.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      other.client.eval.update({
        workspaceSlug: other.workspaceSlug,
        id: suite.id,
        name: "Hijacked",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      other.client.eval.delete({
        workspaceSlug: other.workspaceSlug,
        id: suite.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const memberSession = await createTestSession(
      "Member",
      `member-${crypto.randomUUID()}@example.com`,
    );
    const memberClient = makeRouterClient(memberSession.headers);
    const invite = await client.member.invite.create({
      workspaceSlug,
      role: "member",
    });
    await memberClient.member.invite.accept({ token: invite.token });
    await expect(
      memberClient.eval.create({ workspaceSlug, name: "Nope" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      memberClient.eval.cases.upsert({
        workspaceSlug,
        suiteId: suite.id,
        name: "Nope",
        grader: "exact",
        input: "a",
        expected: "a",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const memberRead = await memberClient.eval.get({
      workspaceSlug,
      id: suite.id,
    });
    expect(memberRead.id).toBe(suite.id);

    const fullSuite = await client.eval.create({
      workspaceSlug,
      name: "Case limit suite",
    });
    for (let index = 0; index < 20; index += 1) {
      await client.eval.cases.upsert({
        workspaceSlug,
        suiteId: fullSuite.id,
        name: `Case ${index + 1}`,
        grader: "exact",
        input: "a",
        expected: "a",
      });
    }
    await expect(
      client.eval.cases.upsert({
        workspaceSlug,
        suiteId: fullSuite.id,
        name: "Case 21",
        grader: "exact",
        input: "a",
        expected: "a",
      }),
    ).rejects.toThrow();
  });

  it("runs a suite with the deterministic mock provider and stores results", async () => {
    const { client, workspaceSlug } = await setup();
    const suite = await createSuiteWithCases(client, workspaceSlug);

    const run = await client.eval.run({
      workspaceSlug,
      suiteId: suite.id,
    });
    expect(run.status).toBe("completed");
    expect(run.provider).toBe("mock");
    expect(run.model).toBe("mock-1");
    expect(run.passCount).toBe(4);
    expect(run.failCount).toBe(0);
    expect(run.total).toBe(4);
    expect(run.isBaseline).toBe(false);
    expect(run.finishedAt).not.toBeNull();

    const results = await db
      .select()
      .from(evalResults)
      .where(eq(evalResults.evalRunId, run.id));
    expect(results).toHaveLength(4);
    expect(results.every((row) => row.status === "pass")).toBe(true);
    const outputs = results.map((row) => row.actualOutput).sort();
    expect(outputs).toEqual(
      [
        "Thanks, we're on it.",
        "We can process a refund within 30 days of purchase.",
        "I can help with that request.",
        '{"verdict":true}',
      ].sort(),
    );
    expect(results.every((row) => row.latencyMs >= 0)).toBe(true);

    const listed = await client.eval.runs.listBySuite({
      workspaceSlug,
      suiteId: suite.id,
    });
    expect(listed.data).toHaveLength(1);
    expect(listed.data[0]?.id).toBe(run.id);

    const detail = await client.eval.runs.getRun({
      workspaceSlug,
      evalRunId: run.id,
    });
    expect(detail.run.id).toBe(run.id);
    expect(detail.run.suiteName).toBe("Support reply quality");
    expect(detail.results).toHaveLength(4);
    expect(detail.baseline).toBeNull();

    const audit = await client.audit.list({ workspaceSlug });
    const actions = audit.data.map((entry) => entry.action);
    expect(actions).toContain("eval.created");
    expect(actions).toContain("eval.run_completed");

    // Members can run evaluations per the role matrix.
    const memberSession = await createTestSession(
      "Member",
      `member-${crypto.randomUUID()}@example.com`,
    );
    const memberClient = makeRouterClient(memberSession.headers);
    const invite = await client.member.invite.create({
      workspaceSlug,
      role: "member",
    });
    await memberClient.member.invite.accept({ token: invite.token });
    const memberRun = await memberClient.eval.run({
      workspaceSlug,
      suiteId: suite.id,
    });
    expect(memberRun.status).toBe("completed");
  });

  it("handles empty suites, single-flight conflicts and stale running sweeps", async () => {
    const { client, workspaceSlug, workspaceId } = await setup();
    const emptySuite = await client.eval.create({
      workspaceSlug,
      name: "Empty suite",
    });
    await expect(
      client.eval.run({ workspaceSlug, suiteId: emptySuite.id }),
    ).rejects.toMatchObject({ code: "suite_empty" });

    const suite = await createSuiteWithCases(
      client,
      workspaceSlug,
      "Busy suite",
      [seedCases[0]],
    );
    const [running] = await db
      .insert(evalRuns)
      .values({
        workspaceId,
        suiteId: suite.id,
        provider: "mock",
        model: "mock-1",
        systemPrompt: "You are a concise support agent.",
        status: "running",
      })
      .returning();
    if (!running) throw new Error("failed to insert running run");

    await expect(
      client.eval.run({ workspaceSlug, suiteId: suite.id }),
    ).rejects.toMatchObject({ code: "eval_in_progress" });

    await db
      .update(evalRuns)
      .set({ startedAt: new Date(Date.now() - 3 * 60 * 1000) })
      .where(eq(evalRuns.id, running.id));

    const fresh = await client.eval.run({
      workspaceSlug,
      suiteId: suite.id,
    });
    expect(fresh.status).toBe("completed");

    const [stale] = await db
      .select()
      .from(evalRuns)
      .where(eq(evalRuns.id, running.id));
    expect(stale?.status).toBe("failed");
    expect(stale?.error).toBe("interrupted");
    expect(stale?.finishedAt).not.toBeNull();
  });

  it("enforces the process-wide limit of two active eval executions", async () => {
    const { client, workspaceSlug, workspaceId } = await setup();
    const suite = await createSuiteWithCases(
      client,
      workspaceSlug,
      "Concurrency suite",
      [seedCases[0]],
    );

    const first = tryAcquireEvalSlot();
    const second = tryAcquireEvalSlot();
    expect(first).toBe(true);
    expect(second).toBe(true);
    try {
      expect(tryAcquireEvalSlot()).toBe(false);
      await expect(
        client.eval.run({ workspaceSlug, suiteId: suite.id }),
      ).rejects.toMatchObject({ code: "server_busy" });
      const rows = await db
        .select({ total: count() })
        .from(evalRuns)
        .where(eq(evalRuns.workspaceId, workspaceId));
      expect(rows[0]?.total).toBe(0);
    } finally {
      releaseEvalSlot();
      releaseEvalSlot();
    }

    const run = await client.eval.run({ workspaceSlug, suiteId: suite.id });
    expect(run.status).toBe("completed");
  });

  it("sets a single baseline per suite transactionally and audits", async () => {
    const { client, workspaceSlug, workspaceId } = await setup();
    const suite = await createSuiteWithCases(
      client,
      workspaceSlug,
      "Baseline suite",
      [seedCases[0]],
    );

    const runOne = await client.eval.run({ workspaceSlug, suiteId: suite.id });
    const runTwo = await client.eval.run({ workspaceSlug, suiteId: suite.id });

    const noBaseline = await client.eval.get({
      workspaceSlug,
      id: suite.id,
    });
    expect(noBaseline.baseline).toBeNull();

    const baselineOne = await client.eval.runs.setBaseline({
      workspaceSlug,
      evalRunId: runOne.id,
    });
    expect(baselineOne.isBaseline).toBe(true);

    const baselineTwo = await client.eval.runs.setBaseline({
      workspaceSlug,
      evalRunId: runTwo.id,
    });
    expect(baselineTwo.isBaseline).toBe(true);

    const allRuns = await db
      .select()
      .from(evalRuns)
      .where(eq(evalRuns.suiteId, suite.id));
    expect(allRuns.filter((row) => row.isBaseline)).toHaveLength(1);
    expect(allRuns.find((row) => row.id === runOne.id)?.isBaseline).toBe(false);

    const suiteDetail = await client.eval.get({
      workspaceSlug,
      id: suite.id,
    });
    expect(suiteDetail.baseline?.id).toBe(runTwo.id);

    const audit = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "eval.baseline_set"));
    expect(audit).toHaveLength(2);

    const [running] = await db
      .insert(evalRuns)
      .values({
        workspaceId,
        suiteId: suite.id,
        provider: "mock",
        model: "mock-1",
        systemPrompt: "x",
        status: "running",
        startedAt: new Date(Date.now() - 5 * 60 * 1000),
      })
      .returning();
    if (!running) throw new Error("failed to insert");
    await expect(
      client.eval.runs.setBaseline({
        workspaceSlug,
        evalRunId: running.id,
      }),
    ).rejects.toThrow();

    const other = await setup();
    await expect(
      other.client.eval.runs.setBaseline({
        workspaceSlug: other.workspaceSlug,
        evalRunId: runOne.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      other.client.eval.runs.getRun({
        workspaceSlug: other.workspaceSlug,
        evalRunId: runOne.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      other.client.eval.runs.listBySuite({
        workspaceSlug: other.workspaceSlug,
        suiteId: suite.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("returns the latest completed eval pass rate for the overview", async () => {
    const { client, workspaceSlug } = await setup();
    expect(await client.eval.latestPassRate({ workspaceSlug })).toBeNull();

    const suite = await createSuiteWithCases(
      client,
      workspaceSlug,
      "Overview rate suite",
      [seedCases[3]],
    );
    const failedRun = await client.eval.run({
      workspaceSlug,
      suiteId: suite.id,
    });
    expect(failedRun.status).toBe("completed");

    const passingSuite = await client.eval.create({
      workspaceSlug,
      name: "Passing overview suite",
    });
    await client.eval.cases.upsert({
      workspaceSlug,
      suiteId: passingSuite.id,
      name: "passes",
      grader: "exact",
      input: JSON.stringify({ mock_output: "ok" }),
      expected: "ok",
    });
    const passingRun = await client.eval.run({
      workspaceSlug,
      suiteId: passingSuite.id,
    });
    expect(passingRun.passCount).toBe(1);

    expect(await client.eval.latestPassRate({ workspaceSlug })).toBe(100);
  });

  it("records provider timeouts as failed cases without failing the run", async () => {
    const { client, workspaceSlug } = await setup();
    const suite = await createSuiteWithCases(
      client,
      workspaceSlug,
      "Timeout suite",
      [seedCases[0], seedCases[1]],
    );

    const envBackup = {
      EVAL_PROVIDER: process.env.EVAL_PROVIDER,
      EVAL_BASE_URL: process.env.EVAL_BASE_URL,
      EVAL_API_KEY: process.env.EVAL_API_KEY,
      EVAL_MODEL: process.env.EVAL_MODEL,
      EVAL_TIMEOUT_MS: process.env.EVAL_TIMEOUT_MS,
      EVAL_SUITE_TIMEOUT_MS: process.env.EVAL_SUITE_TIMEOUT_MS,
    };

    process.env.EVAL_PROVIDER = "openai-compatible";
    process.env.EVAL_BASE_URL = "https://provider.test/v1";
    process.env.EVAL_API_KEY = "test-key";
    process.env.EVAL_MODEL = "test-model";
    process.env.EVAL_TIMEOUT_MS = "20";
    delete process.env.EVAL_SUITE_TIMEOUT_MS;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new Error("aborted by timeout"));
          });
        });
      }),
    );

    try {
      const run = await client.eval.run({
        workspaceSlug,
        suiteId: suite.id,
      });
      expect(run.status).toBe("completed");
      expect(run.provider).toBe("openai-compatible");
      expect(run.model).toBe("test-model");
      expect(run.passCount).toBe(0);
      expect(run.failCount).toBe(2);
      const results = await db
        .select()
        .from(evalResults)
        .where(eq(evalResults.evalRunId, run.id));
      expect(results).toHaveLength(2);
      for (const result of results) {
        expect(result.status).toBe("fail");
        expect(result.reason?.startsWith("provider_error:")).toBe(true);
        expect((result.reason ?? "").length).toBeLessThanOrEqual(500);
        expect(result.actualOutput).toBeNull();
      }
    } finally {
      vi.unstubAllGlobals();
      for (const [key, value] of Object.entries(envBackup)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    }
  });

  it("aborts the suite at the deadline and records remaining cases as suite_timeout", async () => {
    const { client, workspaceSlug } = await setup();
    const suite = await createSuiteWithCases(
      client,
      workspaceSlug,
      "Deadline suite",
      [seedCases[0], seedCases[1], seedCases[2]],
    );

    const envBackup = {
      EVAL_PROVIDER: process.env.EVAL_PROVIDER,
      EVAL_BASE_URL: process.env.EVAL_BASE_URL,
      EVAL_API_KEY: process.env.EVAL_API_KEY,
      EVAL_MODEL: process.env.EVAL_MODEL,
      EVAL_TIMEOUT_MS: process.env.EVAL_TIMEOUT_MS,
      EVAL_SUITE_TIMEOUT_MS: process.env.EVAL_SUITE_TIMEOUT_MS,
    };

    process.env.EVAL_PROVIDER = "openai-compatible";
    process.env.EVAL_BASE_URL = "https://provider.test/v1";
    process.env.EVAL_API_KEY = "test-key";
    process.env.EVAL_MODEL = "test-model";
    process.env.EVAL_TIMEOUT_MS = "5000";
    process.env.EVAL_SUITE_TIMEOUT_MS = "60";
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new Error("aborted by suite deadline"));
          });
        });
      }),
    );

    try {
      const run = await client.eval.run({
        workspaceSlug,
        suiteId: suite.id,
      });
      expect(run.status).toBe("completed");
      expect(run.passCount).toBe(0);
      expect(run.failCount).toBe(3);
      expect(run.total).toBe(3);
      const results = await db
        .select()
        .from(evalResults)
        .where(eq(evalResults.evalRunId, run.id));
      expect(results).toHaveLength(3);
      for (const result of results) {
        expect(result.status).toBe("fail");
        expect(result.reason).toBe("suite_timeout");
      }
    } finally {
      vi.unstubAllGlobals();
      for (const [key, value] of Object.entries(envBackup)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    }
  });
});
