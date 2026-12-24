import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { approvals, auditLogs } from "@/db/schema";
import { handleIngestionRequest } from "@/lib/api/ingestion-handler";
import { createTestSession, makeRouterClient, resetDb } from "@/test/db";

interface Fixture {
  workspaceSlug: string;
  apiKey: string;
  workspaceId: string;
  ownerClient: ReturnType<typeof makeRouterClient>;
  otherApiKey: string;
  otherClient: ReturnType<typeof makeRouterClient>;
  otherWorkspaceSlug: string;
}

const setup = async (): Promise<Fixture> => {
  const session = await createTestSession(
    "Owner",
    `owner-${crypto.randomUUID()}@example.com`,
  );
  const ownerClient = makeRouterClient(session.headers);
  const workspaces = await ownerClient.workspace.listMine();
  const workspaceSlug = workspaces[0]?.slug ?? "";
  const workspaceId = workspaces[0]?.id ?? "";
  const agent = await ownerClient.agent.create({
    workspaceSlug,
    name: "approval-agent",
  });

  const otherSession = await createTestSession(
    "Other",
    `other-${crypto.randomUUID()}@example.com`,
  );
  const otherClient = makeRouterClient(otherSession.headers);
  const otherWorkspaces = await otherClient.workspace.listMine();
  const otherWorkspaceSlug = otherWorkspaces[0]?.slug ?? "";
  const otherAgent = await otherClient.agent.create({
    workspaceSlug: otherWorkspaceSlug,
    name: "other-approval-agent",
  });

  return {
    workspaceSlug,
    apiKey: agent.apiKey,
    workspaceId,
    ownerClient,
    otherApiKey: otherAgent.apiKey,
    otherClient,
    otherWorkspaceSlug,
  };
};

const callApi = (path: string, init?: RequestInit): Promise<Response> =>
  handleIngestionRequest(new Request(`http://localhost/api/v1${path}`, init));

const postJson = (
  path: string,
  apiKey: string,
  body: unknown,
): Promise<Response> =>
  callApi(path, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

const getWithKey = (path: string, apiKey: string): Promise<Response> =>
  callApi(path, {
    headers: { authorization: `Bearer ${apiKey}` },
  });

const createRun = async (apiKey: string): Promise<string> => {
  const res = await postJson("/runs", apiKey, { input: "run" });
  expect(res.status).toBe(201);
  const body = (await res.json()) as { id: string };
  return body.id;
};

describe("approval ingest and procedures", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("creates approval requests with validation and expiry defaults", async () => {
    const fixture = await setup();
    const runId = await createRun(fixture.apiKey);

    const created = await postJson(`/runs/${runId}/approvals`, fixture.apiKey, {
      toolName: "send_email",
      arguments: { to: "customer@example.com" },
      summary: "Send follow-up",
      expiresInSeconds: 3600,
    });
    expect(created.status).toBe(201);
    const body = (await created.json()) as {
      id: string;
      status: string;
      expiresAt: string;
    };
    expect(body.status).toBe("pending");
    const expiresAt = new Date(body.expiresAt).getTime();
    expect(expiresAt).toBeGreaterThan(Date.now() + 3500 * 1000);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + 3600 * 1000 + 5000);

    const defaultExpiry = await postJson(
      `/runs/${runId}/approvals`,
      fixture.apiKey,
      { toolName: "read_file", arguments: {} },
    );
    expect(defaultExpiry.status).toBe(201);
    const defaultBody = (await defaultExpiry.json()) as { expiresAt: string };
    const defaultMs = new Date(defaultBody.expiresAt).getTime();
    expect(defaultMs).toBeGreaterThan(Date.now() + 86300 * 1000);

    for (const bad of [59, 604801, 1.5, "3600"]) {
      const invalid = await postJson(
        `/runs/${runId}/approvals`,
        fixture.apiKey,
        { toolName: "x", arguments: {}, expiresInSeconds: bad },
      );
      expect(invalid.status).toBe(422);
    }

    const emptyTool = await postJson(
      `/runs/${runId}/approvals`,
      fixture.apiKey,
      { toolName: "   ", arguments: {} },
    );
    expect(emptyTool.status).toBe(422);

    const tooBig = await postJson(`/runs/${runId}/approvals`, fixture.apiKey, {
      toolName: "x",
      arguments: { blob: "y".repeat(40 * 1024) },
    });
    expect(tooBig.status).toBe(413);

    const mismatched = await postJson(
      `/runs/${runId}/approvals`,
      fixture.otherApiKey,
      { toolName: "x", arguments: {} },
    );
    expect(mismatched.status).toBe(404);

    await postJson(`/runs/${runId}/finish`, fixture.apiKey, {
      status: "succeeded",
    });
    const afterFinish = await postJson(
      `/runs/${runId}/approvals`,
      fixture.apiKey,
      { toolName: "x", arguments: {} },
    );
    expect(afterFinish.status).toBe(409);
    await expect(afterFinish.json()).resolves.toMatchObject({
      error: { code: "run_finished" },
    });
  });

  it("polls approvals, applies lazy expiry first, and isolates agents", async () => {
    const fixture = await setup();
    const runId = await createRun(fixture.apiKey);
    const created = await postJson(`/runs/${runId}/approvals`, fixture.apiKey, {
      toolName: "send_email",
      arguments: { to: "a@b.c" },
    });
    const approval = (await created.json()) as { id: string };

    const poll = await getWithKey(`/approvals/${approval.id}`, fixture.apiKey);
    expect(poll.status).toBe(200);
    await expect(poll.json()).resolves.toMatchObject({
      id: approval.id,
      status: "pending",
      toolName: "send_email",
      decisionReason: null,
      decidedAt: null,
    });

    const crossAgent = await getWithKey(
      `/approvals/${approval.id}`,
      fixture.otherApiKey,
    );
    expect(crossAgent.status).toBe(404);
    await expect(crossAgent.json()).resolves.toMatchObject({
      error: { code: "not_found" },
    });

    await db
      .update(approvals)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(approvals.id, approval.id));

    const expiredPoll = await getWithKey(
      `/approvals/${approval.id}`,
      fixture.apiKey,
    );
    expect(expiredPoll.status).toBe(200);
    await expect(expiredPoll.json()).resolves.toMatchObject({
      id: approval.id,
      status: "expired",
    });

    const expiredPollAgain = await getWithKey(
      `/approvals/${approval.id}`,
      fixture.apiKey,
    );
    expect(expiredPollAgain.status).toBe(200);

    const audit = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "approval.expired"));
    expect(audit).toHaveLength(1);
  });

  it("lists approvals with default pending oldest-first and history newest-first", async () => {
    const fixture = await setup();
    const runId = await createRun(fixture.apiKey);

    const first = (await (
      await postJson(`/runs/${runId}/approvals`, fixture.apiKey, {
        toolName: "first",
        arguments: {},
      })
    ).json()) as { id: string };
    const second = (await (
      await postJson(`/runs/${runId}/approvals`, fixture.apiKey, {
        toolName: "second",
        arguments: {},
      })
    ).json()) as { id: string };
    const third = (await (
      await postJson(`/runs/${runId}/approvals`, fixture.apiKey, {
        toolName: "third",
        arguments: {},
      })
    ).json()) as { id: string };

    const pending = await fixture.ownerClient.approval.list({
      workspaceSlug: fixture.workspaceSlug,
    });
    expect(pending.data.map((item) => item.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);
    expect(pending.pagination.total).toBe(3);

    const count = await fixture.ownerClient.approval.pendingCount({
      workspaceSlug: fixture.workspaceSlug,
    });
    expect(count).toBe(3);

    await fixture.ownerClient.approval.decide({
      workspaceSlug: fixture.workspaceSlug,
      id: first.id,
      decision: "approved",
      reason: "looks good",
    });

    const history = await fixture.ownerClient.approval.list({
      workspaceSlug: fixture.workspaceSlug,
      status: "approved",
    });
    expect(history.data).toHaveLength(1);
    expect(history.data[0]?.id).toBe(first.id);
    expect(history.data[0]?.decisionReason).toBe("looks good");
    expect(history.data[0]?.deciderName).toBe("Owner");

    const newPendingCount = await fixture.ownerClient.approval.pendingCount({
      workspaceSlug: fixture.workspaceSlug,
    });
    expect(newPendingCount).toBe(2);
  });

  it("decides approvals, records user/time/audit, and rejects non-pending states", async () => {
    const fixture = await setup();
    const runId = await createRun(fixture.apiKey);
    const created = (await (
      await postJson(`/runs/${runId}/approvals`, fixture.apiKey, {
        toolName: "delete_file",
        arguments: { path: "/tmp/a" },
      })
    ).json()) as { id: string };

    const rejected = await fixture.ownerClient.approval.decide({
      workspaceSlug: fixture.workspaceSlug,
      id: created.id,
      decision: "rejected",
      reason: "not allowed",
    });
    expect(rejected.status).toBe("rejected");
    expect(rejected.decisionReason).toBe("not allowed");
    expect(rejected.decidedBy).not.toBeNull();
    expect(rejected.decidedAt).not.toBeNull();

    const [stored] = await db
      .select()
      .from(approvals)
      .where(eq(approvals.id, created.id));
    expect(stored?.status).toBe("rejected");
    expect(stored?.decisionReason).toBe("not allowed");

    const audit = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "approval.rejected"));
    expect(audit).toHaveLength(1);

    await expect(
      fixture.ownerClient.approval.decide({
        workspaceSlug: fixture.workspaceSlug,
        id: created.id,
        decision: "approved",
      }),
    ).rejects.toMatchObject({ code: "approval_not_pending" });

    await expect(
      fixture.otherClient.approval.decide({
        workspaceSlug: fixture.otherWorkspaceSlug,
        id: created.id,
        decision: "approved",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      fixture.otherClient.approval.get({
        workspaceSlug: fixture.otherWorkspaceSlug,
        id: created.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const reasonTooLong = await fixture.ownerClient.approval
      .decide({
        workspaceSlug: fixture.workspaceSlug,
        id: created.id,
        decision: "approved",
        reason: "x".repeat(501),
      })
      .catch((error: unknown) => error);
    expect(reasonTooLong).toBeTruthy();
  });

  it("expires before deciding and allows exactly one of two concurrent decisions", async () => {
    const fixture = await setup();
    const runId = await createRun(fixture.apiKey);

    const concurrent = (await (
      await postJson(`/runs/${runId}/approvals`, fixture.apiKey, {
        toolName: "concurrent_tool",
        arguments: {},
      })
    ).json()) as { id: string };

    const results = await Promise.allSettled([
      fixture.ownerClient.approval.decide({
        workspaceSlug: fixture.workspaceSlug,
        id: concurrent.id,
        decision: "approved",
        reason: "first",
      }),
      fixture.ownerClient.approval.decide({
        workspaceSlug: fixture.workspaceSlug,
        id: concurrent.id,
        decision: "rejected",
        reason: "second",
      }),
    ]);

    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejectedResults = results.filter(
      (result) => result.status === "rejected",
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejectedResults).toHaveLength(1);
    const rejection = rejectedResults[0];
    if (rejection?.status === "rejected") {
      expect(rejection.reason).toMatchObject({ code: "approval_not_pending" });
    }

    const auditCount = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, concurrent.id));
    const decisionAudits = auditCount.filter(
      (row) =>
        row.action === "approval.approved" ||
        row.action === "approval.rejected",
    );
    expect(decisionAudits).toHaveLength(1);

    const expiring = (await (
      await postJson(`/runs/${runId}/approvals`, fixture.apiKey, {
        toolName: "expiring_tool",
        arguments: {},
      })
    ).json()) as { id: string };
    await db
      .update(approvals)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(approvals.id, expiring.id));

    await expect(
      fixture.ownerClient.approval.decide({
        workspaceSlug: fixture.workspaceSlug,
        id: expiring.id,
        decision: "approved",
      }),
    ).rejects.toMatchObject({ code: "approval_not_pending" });

    const [expiredRow] = await db
      .select()
      .from(approvals)
      .where(eq(approvals.id, expiring.id));
    expect(expiredRow?.status).toBe("expired");

    const expiredAudit = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "approval.expired"));
    expect(
      expiredAudit.filter((row) => row.targetId === expiring.id),
    ).toHaveLength(1);
  });
});
