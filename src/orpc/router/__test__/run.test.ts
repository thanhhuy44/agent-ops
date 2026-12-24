import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { approvals, runEvents, runs } from "@/db/schema";
import { createTestSession, makeRouterClient, resetDb } from "@/test/db";

interface Setup {
  workspaceSlug: string;
  workspaceId: string;
  agentId: string;
  client: ReturnType<typeof makeRouterClient>;
  otherClient: ReturnType<typeof makeRouterClient>;
  otherWorkspaceSlug: string;
}

const setup = async (): Promise<Setup> => {
  const session = await createTestSession(
    "Owner",
    `owner-${crypto.randomUUID()}@example.com`,
  );
  const client = makeRouterClient(session.headers);
  const workspaces = await client.workspace.listMine();
  const workspace = workspaces[0];
  if (!workspace) throw new Error("workspace missing");
  const agent = await client.agent.create({
    workspaceSlug: workspace.slug,
    name: "runs-agent",
  });

  const otherSession = await createTestSession(
    "Other",
    `other-${crypto.randomUUID()}@example.com`,
  );
  const otherClient = makeRouterClient(otherSession.headers);
  const otherWorkspaces = await otherClient.workspace.listMine();
  return {
    workspaceSlug: workspace.slug,
    workspaceId: workspace.id,
    agentId: agent.agent.id,
    client,
    otherClient,
    otherWorkspaceSlug: otherWorkspaces[0]?.slug ?? "",
  };
};

const insertRun = async (
  workspaceId: string,
  agentId: string,
  overrides: Partial<typeof runs.$inferInsert> = {},
) => {
  const [row] = await db
    .insert(runs)
    .values({
      workspaceId,
      agentId,
      input: {},
      ...overrides,
    })
    .returning();
  if (!row) throw new Error("run not inserted");
  return row;
};

describe("run procedures", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("lists runs with filters, pagination and workspace isolation", async () => {
    const setupData = await setup();
    const now = Date.now();
    const older = await insertRun(setupData.workspaceId, setupData.agentId, {
      externalId: "order-older",
      status: "succeeded",
      inputTokens: 10,
      outputTokens: 20,
      costMicroUsd: 500,
      startedAt: new Date(now - 60_000),
      finishedAt: new Date(now - 50_000),
    });
    const newer = await insertRun(setupData.workspaceId, setupData.agentId, {
      externalId: "order-newer",
      status: "running",
      startedAt: new Date(now),
    });

    const all = await setupData.client.run.list({
      workspaceSlug: setupData.workspaceSlug,
    });
    expect(all.data.map((run) => run.id)).toEqual([newer.id, older.id]);
    expect(all.data[0]?.agentName).toBe("runs-agent");
    expect(all.pagination.total).toBe(2);

    const running = await setupData.client.run.list({
      workspaceSlug: setupData.workspaceSlug,
      status: "running",
    });
    expect(running.data).toHaveLength(1);
    expect(running.data[0]?.id).toBe(newer.id);

    const searched = await setupData.client.run.list({
      workspaceSlug: setupData.workspaceSlug,
      search: "older",
    });
    expect(searched.data).toHaveLength(1);
    expect(searched.data[0]?.id).toBe(older.id);

    const byAgent = await setupData.client.run.list({
      workspaceSlug: setupData.workspaceSlug,
      agentId: setupData.agentId,
    });
    expect(byAgent.data).toHaveLength(2);

    const page = await setupData.client.run.list({
      workspaceSlug: setupData.workspaceSlug,
      page: 1,
      limit: 1,
    });
    expect(page.data).toHaveLength(1);
    expect(page.pagination.total).toBe(2);

    const other = await setupData.otherClient.run.list({
      workspaceSlug: setupData.otherWorkspaceSlug,
    });
    expect(other.data).toHaveLength(0);
  });

  it("returns run detail with ordered events and pending approvals", async () => {
    const setupData = await setup();
    const run = await insertRun(setupData.workspaceId, setupData.agentId, {
      externalId: "detail-run",
    });
    const t1 = new Date("2026-01-01T00:00:00Z");
    const t2 = new Date("2026-01-01T00:00:01Z");
    await db.insert(runEvents).values([
      {
        runId: run.id,
        workspaceId: setupData.workspaceId,
        type: "message",
        payload: { text: "second" },
        createdAt: t2,
      },
      {
        runId: run.id,
        workspaceId: setupData.workspaceId,
        type: "tool_call",
        name: "search",
        payload: { q: "x" },
        createdAt: t1,
      },
    ]);
    await db.insert(approvals).values({
      workspaceId: setupData.workspaceId,
      runId: run.id,
      toolName: "send_email",
      arguments: { to: "a@b.c" },
      expiresAt: new Date(Date.now() + 60_000),
    });

    const detail = await setupData.client.run.get({
      workspaceSlug: setupData.workspaceSlug,
      id: run.id,
    });
    expect(detail.id).toBe(run.id);
    expect(detail.agentName).toBe("runs-agent");
    expect(detail.events).toHaveLength(2);
    expect(detail.events[0]?.type).toBe("tool_call");
    expect(detail.events[1]?.type).toBe("message");
    expect(detail.pendingApprovals).toHaveLength(1);
    expect(detail.pendingApprovals[0]?.toolName).toBe("send_email");

    await expect(
      setupData.client.run.get({
        workspaceSlug: setupData.workspaceSlug,
        id: crypto.randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      setupData.otherClient.run.get({
        workspaceSlug: setupData.otherWorkspaceSlug,
        id: run.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("computes running and failed-24h stats", async () => {
    const setupData = await setup();
    await insertRun(setupData.workspaceId, setupData.agentId, {
      status: "running",
    });
    await insertRun(setupData.workspaceId, setupData.agentId, {
      status: "running",
    });
    await insertRun(setupData.workspaceId, setupData.agentId, {
      status: "failed",
      finishedAt: new Date(Date.now() - 60_000),
    });
    await insertRun(setupData.workspaceId, setupData.agentId, {
      status: "failed",
      finishedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
      startedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
    });
    await insertRun(setupData.workspaceId, setupData.agentId, {
      status: "succeeded",
      finishedAt: new Date(),
    });

    const stats = await setupData.client.run.stats({
      workspaceSlug: setupData.workspaceSlug,
    });
    expect(stats).toEqual({ runningCount: 2, failed24hCount: 1 });
  });
});
