import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { approvals, runs } from "@/db/schema";
import { createTestSession, makeRouterClient, resetDb } from "@/test/db";

describe("approval history listing", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("lists approved, rejected and expired approvals newest-first with history flag", async () => {
    const session = await createTestSession("Owner", "history@example.com");
    const client = makeRouterClient(session.headers);
    const workspace = (await client.workspace.listMine())[0];
    if (!workspace) throw new Error("workspace missing");
    const agent = await client.agent.create({
      workspaceSlug: workspace.slug,
      name: "history-agent",
    });
    const [run] = await db
      .insert(runs)
      .values({
        workspaceId: workspace.id,
        agentId: agent.agent.id,
        input: {},
      })
      .returning();
    if (!run) throw new Error("run missing");

    const base = {
      workspaceId: workspace.id,
      runId: run.id,
      toolName: "tool",
      arguments: {},
      expiresAt: new Date(Date.now() + 60_000),
    };
    await db.insert(approvals).values([
      {
        ...base,
        toolName: "approved-tool",
        status: "approved",
        requestedAt: new Date("2026-01-01T00:00:00Z"),
        decidedAt: new Date("2026-01-01T00:01:00Z"),
        decisionReason: "ok",
      },
      {
        ...base,
        toolName: "rejected-tool",
        status: "rejected",
        requestedAt: new Date("2026-01-02T00:00:00Z"),
        decidedAt: new Date("2026-01-02T00:01:00Z"),
      },
      {
        ...base,
        toolName: "expired-tool",
        status: "expired",
        requestedAt: new Date("2026-01-03T00:00:00Z"),
      },
      {
        ...base,
        toolName: "pending-tool",
        status: "pending",
        requestedAt: new Date("2026-01-04T00:00:00Z"),
      },
    ]);

    const history = await client.approval.list({
      workspaceSlug: workspace.slug,
      history: true,
    });
    expect(history.data.map((item) => item.toolName)).toEqual([
      "expired-tool",
      "rejected-tool",
      "approved-tool",
    ]);
    expect(history.pagination.total).toBe(3);

    const pending = await client.approval.list({
      workspaceSlug: workspace.slug,
    });
    expect(pending.data.map((item) => item.toolName)).toEqual(["pending-tool"]);
  });
});
