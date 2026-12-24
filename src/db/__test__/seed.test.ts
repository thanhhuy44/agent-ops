import { count, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { resetDemoData } from "@/db/demo-reset";
import {
  agentKeys,
  agents,
  approvals,
  auditLogs,
  evalCases,
  evalResults,
  evalRuns,
  evalSuites,
  runs,
  user,
  workspaceMembers,
  workspaces,
} from "@/db/schema";
import { seedDemoData } from "@/db/seed";
import { createTestSession, makeRouterClient, resetDb } from "@/test/db";

describe("demo seed and reset", () => {
  beforeEach(async () => {
    await resetDb();
    delete process.env.SEED_DEMO_EMAIL;
    delete process.env.SEED_DEMO_PASSWORD;
  });

  it("seeds demo data idempotently", async () => {
    const first = await seedDemoData();
    expect(first.skipped).toBe(false);
    expect(first.apiKeys).toHaveLength(2);

    const workspace = (
      await db.select().from(workspaces).where(eq(workspaces.slug, "demo"))
    )[0];
    expect(workspace?.name).toBe("Demo Workspace");
    const members = await db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, workspace?.id ?? ""));
    expect(members).toHaveLength(1);
    expect(members[0]?.role).toBe("owner");

    const demoUser = (
      await db.select().from(user).where(eq(user.email, "demo@agent-ops.local"))
    )[0];
    expect(demoUser?.emailVerified).toBe(true);

    const agentRows = await db.select().from(agents);
    expect(agentRows.map((row) => row.name).sort()).toEqual([
      "research-agent",
      "support-agent",
    ]);
    const keyRows = await db.select().from(agentKeys);
    expect(keyRows).toHaveLength(2);

    const runRows = await db.select().from(runs);
    expect(runRows).toHaveLength(6);
    const statusCounts = runRows.reduce<Record<string, number>>((acc, row) => {
      acc[row.status] = (acc[row.status] ?? 0) + 1;
      return acc;
    }, {});
    expect(statusCounts).toEqual({ succeeded: 3, failed: 1, running: 2 });

    const approvalRows = await db.select().from(approvals);
    expect(approvalRows).toHaveLength(6);
    const approvalCounts = approvalRows.reduce<Record<string, number>>(
      (acc, row) => {
        acc[row.status] = (acc[row.status] ?? 0) + 1;
        return acc;
      },
      {},
    );
    expect(approvalCounts).toEqual({
      pending: 2,
      approved: 2,
      rejected: 1,
      expired: 1,
    });

    const audit = await db.select().from(auditLogs);
    expect(audit.length).toBeGreaterThan(0);

    const suites = await db
      .select()
      .from(evalSuites)
      .where(eq(evalSuites.workspaceId, workspace?.id ?? ""));
    expect(suites).toHaveLength(1);
    expect(suites[0]?.name).toBe("Support reply quality");
    expect(suites[0]?.systemPrompt).toBe("You are a concise support agent.");
    const cases = await db
      .select()
      .from(evalCases)
      .where(eq(evalCases.suiteId, suites[0]?.id ?? ""));
    expect(cases).toHaveLength(4);
    expect(cases.map((item) => item.grader).sort()).toEqual([
      "contains",
      "exact",
      "json_field",
      "not_contains",
    ]);

    const evalRunRows = await db
      .select()
      .from(evalRuns)
      .where(eq(evalRuns.suiteId, suites[0]?.id ?? ""));
    expect(evalRunRows).toHaveLength(2);
    const baseline = evalRunRows.find((row) => row.isBaseline);
    expect(baseline?.passCount).toBe(4);
    expect(baseline?.failCount).toBe(0);
    expect(baseline?.total).toBe(4);
    expect(baseline?.provider).toBe("mock");
    expect(baseline?.model).toBe("mock-1");
    expect(baseline?.status).toBe("completed");
    const regressed = evalRunRows.find((row) => !row.isBaseline);
    expect(regressed?.passCount).toBe(3);
    expect(regressed?.failCount).toBe(1);
    expect(regressed?.total).toBe(4);
    expect(regressed?.status).toBe("completed");

    const results = await db
      .select()
      .from(evalResults)
      .where(eq(evalResults.evalRunId, regressed?.id ?? ""));
    expect(results).toHaveLength(4);
    const failedResult = results.find((row) => row.status === "fail");
    expect(failedResult?.actualOutput).toBe("I cannot help with that");
    expect(failedResult?.grader).toBe("not_contains");
    expect(results.filter((row) => row.status === "pass")).toHaveLength(3);

    const auditActions = audit.map((row) => row.action);
    expect(auditActions).toContain("eval.run_completed");
    expect(auditActions).toContain("eval.baseline_set");

    const second = await seedDemoData();
    expect(second.skipped).toBe(true);
    expect(await db.select({ total: count() }).from(runs)).toEqual([
      { total: 6 },
    ]);
    expect(await db.select().from(agents)).toHaveLength(2);
    expect(await db.select().from(evalSuites)).toHaveLength(1);
  });

  it("resets only the demo user and restores the seeded state", async () => {
    await seedDemoData();

    const other = await createTestSession(
      "Other User",
      "other-user@example.com",
    );
    const otherClient = makeRouterClient(other.headers);
    const otherWorkspaces = await otherClient.workspace.listMine();
    expect(otherWorkspaces).toHaveLength(1);

    const demoUser = (
      await db.select().from(user).where(eq(user.email, "demo@agent-ops.local"))
    )[0];
    if (!demoUser) throw new Error("demo user missing");
    const demoWorkspace = (
      await db.select().from(workspaces).where(eq(workspaces.slug, "demo"))
    )[0];
    if (!demoWorkspace) throw new Error("demo workspace missing");

    // Mutate demo state like a visitor would: approve a pending approval.
    const pending = (
      await db
        .select()
        .from(approvals)
        .where(eq(approvals.workspaceId, demoWorkspace.id))
    ).find((row) => row.status === "pending");
    if (!pending) throw new Error("pending approval missing");
    await db
      .update(approvals)
      .set({
        status: "approved",
        decidedBy: demoUser.id,
        decidedAt: new Date(),
      })
      .where(eq(approvals.id, pending.id));

    const reset = await resetDemoData();
    expect(reset.skipped).toBe(false);

    const demoAfter = (
      await db.select().from(user).where(eq(user.email, "demo@agent-ops.local"))
    )[0];
    expect(demoAfter?.id).not.toBe(demoUser.id);
    const workspaceAfter = (
      await db.select().from(workspaces).where(eq(workspaces.slug, "demo"))
    )[0];
    expect(workspaceAfter?.id).toBeTruthy();

    const pendingAfter = await db
      .select()
      .from(approvals)
      .where(eq(approvals.status, "pending"));
    expect(pendingAfter).toHaveLength(2);

    const otherAfter = (
      await db
        .select()
        .from(user)
        .where(eq(user.email, "other-user@example.com"))
    )[0];
    expect(otherAfter?.id).toBe(other.userId);
    const otherWorkspaceRows = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, otherWorkspaces[0]?.id ?? ""));
    expect(otherWorkspaceRows).toHaveLength(1);
  });

  it("refuses to reset when SEED_DEMO_EMAIL is explicitly empty", async () => {
    await seedDemoData();
    process.env.SEED_DEMO_EMAIL = "";
    await expect(resetDemoData()).rejects.toThrow(/SEED_DEMO_EMAIL/);
    delete process.env.SEED_DEMO_EMAIL;
  });
});
