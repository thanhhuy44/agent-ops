import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { approvals, auditLogs, runs } from "@/db/schema";
import { sweepExpiredApprovals } from "@/lib/approvals/expiry";
import { createTestSession, makeRouterClient, resetDb } from "@/test/db";

describe("approval expiry sweep", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("marks only expired pending approvals and writes one audit row per transition", async () => {
    const session = await createTestSession("Owner", "expiry@example.com");
    const client = makeRouterClient(session.headers);
    const workspaces = await client.workspace.listMine();
    const workspace = workspaces[0];
    if (!workspace) throw new Error("workspace missing");
    const agent = await client.agent.create({
      workspaceSlug: workspace.slug,
      name: "expiry-agent",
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

    const [expired] = await db
      .insert(approvals)
      .values({
        workspaceId: workspace.id,
        runId: run.id,
        toolName: "delete_data",
        arguments: {},
        expiresAt: new Date(Date.now() - 60_000),
      })
      .returning();
    const [active] = await db
      .insert(approvals)
      .values({
        workspaceId: workspace.id,
        runId: run.id,
        toolName: "send_email",
        arguments: {},
        expiresAt: new Date(Date.now() + 60_000),
      })
      .returning();

    expect(await sweepExpiredApprovals(workspace.id)).toBe(1);
    expect(await sweepExpiredApprovals(workspace.id)).toBe(0);

    const [expiredRow] = await db
      .select()
      .from(approvals)
      .where(eq(approvals.id, expired?.id ?? ""));
    const [activeRow] = await db
      .select()
      .from(approvals)
      .where(eq(approvals.id, active?.id ?? ""));
    expect(expiredRow?.status).toBe("expired");
    expect(activeRow?.status).toBe("pending");

    const auditRows = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "approval.expired"));
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]?.targetId).toBe(expired?.id);
    expect(auditRows[0]?.actorUserId).toBeNull();
  });
});
