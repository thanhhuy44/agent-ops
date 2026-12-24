import type { RouterClient } from "@orpc/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { agentKeys } from "@/db/schema";
import { hashApiKey, verifyApiKey } from "@/lib/api-keys/keys";
import type router from "@/orpc/router";
import { createTestSession, makeRouterClient, resetDb } from "@/test/db";

type TestRouterClient = RouterClient<typeof router>;

const setupOwner = async (): Promise<{
  client: TestRouterClient;
  workspaceSlug: string;
  userId: string;
}> => {
  const session = await createTestSession(
    "Owner",
    `owner-${crypto.randomUUID()}@example.com`,
  );
  const client = makeRouterClient(session.headers);
  const workspaces = await client.workspace.listMine();
  const workspaceSlug = workspaces[0]?.slug ?? "";
  return { client, workspaceSlug, userId: session.userId };
};

describe("agent procedures", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("creates an agent and returns the API key once, storing only hash + prefix", async () => {
    const { client, workspaceSlug } = await setupOwner();

    const created = await client.agent.create({
      workspaceSlug,
      name: "support-agent",
      description: "Handles support requests",
    });

    expect(created.apiKey).toMatch(/^aok_/);
    expect(created.apiKey).toHaveLength(47);
    expect(created.agent.name).toBe("support-agent");

    const keys = await db.select().from(agentKeys);
    expect(keys).toHaveLength(1);
    expect(keys[0]?.keyPrefix).toBe(created.apiKey.slice(0, 12));
    expect(keys[0]?.keyHash).toBe(hashApiKey(created.apiKey));
    expect(keys[0]?.keyHash).not.toBe(created.apiKey);
    expect(verifyApiKey(created.apiKey, keys[0]?.keyHash ?? "")).toBe(true);

    const list = await client.agent.list({ workspaceSlug });
    expect(list.data).toHaveLength(1);
    const serialized = JSON.stringify(list);
    expect(serialized).not.toContain(created.apiKey);
    expect(serialized).not.toContain(keys[0]?.keyHash ?? "");
    expect(list.data[0]?.key?.keyPrefix).toBe(created.apiKey.slice(0, 12));

    const audit = await client.audit.list({ workspaceSlug });
    const actions = audit.data.map((entry: { action: string }) => entry.action);
    expect(actions).toContain("agent.created");
    expect(actions).toContain("agent.key_created");
  });

  it("rejects duplicate agent names in the same workspace", async () => {
    const { client, workspaceSlug } = await setupOwner();
    await client.agent.create({ workspaceSlug, name: "support-agent" });

    await expect(
      client.agent.create({ workspaceSlug, name: "support-agent" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("logs audit rows for create and update and enforces workspace isolation", async () => {
    const { client, workspaceSlug } = await setupOwner();
    const other = await setupOwner();
    const created = await client.agent.create({
      workspaceSlug,
      name: "research-agent",
    });

    const updated = await client.agent.update({
      workspaceSlug,
      id: created.agent.id,
      name: "research-agent-v2",
      description: "Updated",
    });
    expect(updated.name).toBe("research-agent-v2");
    expect(updated.description).toBe("Updated");

    const audit = await client.audit.list({ workspaceSlug });
    expect(
      audit.data.some(
        (entry: { action: string }) => entry.action === "agent.updated",
      ),
    ).toBe(true);

    await expect(
      other.client.agent.get({
        workspaceSlug: other.workspaceSlug,
        id: created.agent.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      other.client.agent.update({
        workspaceSlug: other.workspaceSlug,
        id: created.agent.id,
        name: "hijacked",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      other.client.agent.delete({
        workspaceSlug: other.workspaceSlug,
        id: created.agent.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("forbids members from creating agents", async () => {
    const { client: ownerClient, workspaceSlug } = await setupOwner();
    const member = await createTestSession(
      "Member",
      `member-${crypto.randomUUID()}@example.com`,
    );
    const memberClient = makeRouterClient(member.headers);
    const invite = await ownerClient.member.invite.create({
      workspaceSlug,
      role: "member",
    });
    await memberClient.member.invite.accept({ token: invite.token });

    await expect(
      memberClient.agent.create({ workspaceSlug, name: "nope" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const list = await memberClient.agent.list({ workspaceSlug });
    expect(list.data).toEqual([]);
  });

  it("rotates keys, invalidating the old key material, and can re-enable after revoke", async () => {
    const { client, workspaceSlug } = await setupOwner();
    const created = await client.agent.create({
      workspaceSlug,
      name: "rotate-agent",
    });

    const rotated = await client.agent.rotateKey({
      workspaceSlug,
      id: created.agent.id,
    });
    expect(rotated.apiKey).not.toBe(created.apiKey);
    expect(rotated.apiKey).toHaveLength(47);

    const [row] = await db
      .select()
      .from(agentKeys)
      .where(eq(agentKeys.agentId, created.agent.id));
    expect(row?.keyHash).toBe(hashApiKey(rotated.apiKey));
    expect(verifyApiKey(created.apiKey, row?.keyHash ?? "")).toBe(false);
    expect(row?.revokedAt).toBeNull();

    const revoked = await client.agent.revokeKey({
      workspaceSlug,
      id: created.agent.id,
    });
    expect(revoked.success).toBe(true);
    const [revokedRow] = await db
      .select()
      .from(agentKeys)
      .where(eq(agentKeys.agentId, created.agent.id));
    expect(revokedRow?.revokedAt).not.toBeNull();

    const reenabled = await client.agent.rotateKey({
      workspaceSlug,
      id: created.agent.id,
    });
    const [activeRow] = await db
      .select()
      .from(agentKeys)
      .where(eq(agentKeys.agentId, created.agent.id));
    expect(activeRow?.revokedAt).toBeNull();
    expect(activeRow?.keyHash).toBe(hashApiKey(reenabled.apiKey));

    const audit = await client.audit.list({ workspaceSlug });
    const actions = audit.data.map((entry: { action: string }) => entry.action);
    expect(actions).toContain("agent.key_rotated");
    expect(actions).toContain("agent.key_revoked");
  });

  it("lists agents with search and pagination and deletes agents", async () => {
    const { client, workspaceSlug } = await setupOwner();
    await client.agent.create({ workspaceSlug, name: "support-agent" });
    await client.agent.create({ workspaceSlug, name: "research-agent" });

    const filtered = await client.agent.list({
      workspaceSlug,
      search: "support",
    });
    expect(filtered.data.map((agent) => agent.name)).toEqual(["support-agent"]);
    expect(filtered.pagination.total).toBe(1);

    const page = await client.agent.list({
      workspaceSlug,
      page: 1,
      limit: 1,
    });
    expect(page.data).toHaveLength(1);
    expect(page.pagination.total).toBe(2);

    const target = filtered.data[0];
    if (!target) throw new Error("expected agent");
    const deleted = await client.agent.delete({
      workspaceSlug,
      id: target.id,
    });
    expect(deleted).toEqual({ success: true });
    await expect(
      client.agent.get({ workspaceSlug, id: target.id }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("validates names and descriptions", async () => {
    const { client, workspaceSlug } = await setupOwner();
    await expect(
      client.agent.create({ workspaceSlug, name: "   " }),
    ).rejects.toThrow();
    await expect(
      client.agent.create({
        workspaceSlug,
        name: "x".repeat(121),
      }),
    ).rejects.toThrow();
  });
});

