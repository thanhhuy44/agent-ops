import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { agentKeys, runs } from "@/db/schema";
import { handleIngestionRequest } from "@/lib/api/ingestion-handler";
import { createTestSession, makeRouterClient, resetDb } from "@/test/db";

interface AgentFixture {
  workspaceSlug: string;
  apiKey: string;
  agentId: string;
}

const setupAgent = async (): Promise<AgentFixture> => {
  const session = await createTestSession(
    "Owner",
    `owner-${crypto.randomUUID()}@example.com`,
  );
  const client = makeRouterClient(session.headers);
  const workspaces = await client.workspace.listMine();
  const workspaceSlug = workspaces[0]?.slug ?? "";
  const created = await client.agent.create({
    workspaceSlug,
    name: `agent-${crypto.randomUUID().slice(0, 8)}`,
  });
  return { workspaceSlug, apiKey: created.apiKey, agentId: created.agent.id };
};

const callApi = (path: string, init?: RequestInit): Promise<Response> =>
  handleIngestionRequest(new Request(`http://localhost/api/v1${path}`, init));

const postJson = (
  path: string,
  apiKey: string,
  body: unknown,
  headers?: Record<string, string>,
): Promise<Response> =>
  callApi(path, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("ingestion POST /runs", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("rejects missing, malformed and revoked API keys with 401 invalid_api_key", async () => {
    const fixture = await setupAgent();

    const missing = await callApi("/runs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: {} }),
    });
    expect(missing.status).toBe(401);
    await expect(missing.json()).resolves.toMatchObject({
      error: { code: "invalid_api_key" },
    });

    const malformed = await postJson("/runs", "not-a-key", { input: {} });
    expect(malformed.status).toBe(401);
    await expect(malformed.json()).resolves.toMatchObject({
      error: { code: "invalid_api_key" },
    });

    const session = await createTestSession(
      "Owner2",
      `owner-${crypto.randomUUID()}@example.com`,
    );
    const client = makeRouterClient(session.headers);
    const workspaces = await client.workspace.listMine();
    const slug = workspaces[0]?.slug ?? "";
    const created = await client.agent.create({
      workspaceSlug: slug,
      name: "revoked-agent",
    });
    await client.agent.revokeKey({
      workspaceSlug: slug,
      id: created.agent.id,
    });
    const revoked = await postJson("/runs", created.apiKey, { input: {} });
    expect(revoked.status).toBe(401);
    await expect(revoked.json()).resolves.toMatchObject({
      error: { code: "invalid_api_key" },
    });
    expect(fixture.apiKey).toBeTruthy();
  });

  it("creates a run (201), updates lastUsedAt and stores input/metadata", async () => {
    const fixture = await setupAgent();

    const before = await db
      .select()
      .from(agentKeys)
      .where(eq(agentKeys.agentId, fixture.agentId));
    expect(before[0]?.lastUsedAt).toBeNull();

    const response = await postJson("/runs", fixture.apiKey, {
      externalId: "order-123",
      input: { prompt: "hello" },
      metadata: { channel: "api" },
    });
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      id: string;
      status: string;
      startedAt: string;
      externalId: string;
    };
    expect(body.status).toBe("running");
    expect(body.externalId).toBe("order-123");
    expect(typeof body.id).toBe("string");
    expect(new Date(body.startedAt).toISOString()).toBe(body.startedAt);

    const [stored] = await db.select().from(runs).where(eq(runs.id, body.id));
    expect(stored?.input).toEqual({ prompt: "hello" });
    expect(stored?.metadata).toEqual({ channel: "api" });
    expect(stored?.agentId).toBe(fixture.agentId);

    const after = await db
      .select()
      .from(agentKeys)
      .where(eq(agentKeys.agentId, fixture.agentId));
    expect(after[0]?.lastUsedAt).not.toBeNull();
  });

  it("returns 200 with the existing run for a replayed externalId", async () => {
    const fixture = await setupAgent();

    const first = await postJson("/runs", fixture.apiKey, {
      externalId: "replay-1",
      input: "hello",
    });
    expect(first.status).toBe(201);
    const firstBody = (await first.json()) as { id: string };

    const second = await postJson("/runs", fixture.apiKey, {
      externalId: "replay-1",
      input: "different",
    });
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as { id: string };
    expect(secondBody.id).toBe(firstBody.id);

    const stored = await db.select().from(runs);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.input).toBe("hello");
  });

  it("allows the same externalId for different agents", async () => {
    const first = await setupAgent();
    const session = await createTestSession(
      "Other",
      `other-${crypto.randomUUID()}@example.com`,
    );
    const client = makeRouterClient(session.headers);
    const workspaces = await client.workspace.listMine();
    const slug = workspaces[0]?.slug ?? "";
    const agent = await client.agent.create({
      workspaceSlug: slug,
      name: "second-agent",
    });

    const r1 = await postJson("/runs", first.apiKey, {
      externalId: "shared",
      input: {},
    });
    const r2 = await postJson("/runs", agent.apiKey, {
      externalId: "shared",
      input: {},
    });
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
  });

  it("returns 422 validation_error with zod issues for invalid bodies", async () => {
    const fixture = await setupAgent();

    const missingInput = await postJson("/runs", fixture.apiKey, {
      metadata: {},
    });
    expect(missingInput.status).toBe(422);
    const body = (await missingInput.json()) as {
      error: { code: string; details: unknown };
    };
    expect(body.error.code).toBe("validation_error");
    expect(body.error.details).toBeTruthy();

    const longExternalId = await postJson("/runs", fixture.apiKey, {
      externalId: "x".repeat(129),
      input: {},
    });
    expect(longExternalId.status).toBe(422);
  });

  it("returns 415 for non-JSON content types", async () => {
    const fixture = await setupAgent();

    const textPlain = await callApi("/runs", {
      method: "POST",
      headers: {
        authorization: `Bearer ${fixture.apiKey}`,
        "content-type": "text/plain",
      },
      body: JSON.stringify({ input: {} }),
    });
    expect(textPlain.status).toBe(415);
    await expect(textPlain.json()).resolves.toMatchObject({
      error: { code: "unsupported_media_type" },
    });

    const noType = await callApi("/runs", {
      method: "POST",
      headers: { authorization: `Bearer ${fixture.apiKey}` },
      body: JSON.stringify({ input: {} }),
    });
    expect(noType.status).toBe(415);
  });

  it("returns 413 payload_too_large when the body exceeds 256 KB", async () => {
    const fixture = await setupAgent();
    const big = "a".repeat(257 * 1024);

    const response = await postJson("/runs", fixture.apiKey, {
      input: big,
    });
    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "payload_too_large" },
    });
  });

  it("serves OpenAPI JSON with the run creation path", async () => {
    const response = await callApi("/openapi.json");
    expect(response.status).toBe(200);
    const spec = (await response.json()) as {
      paths?: Record<string, unknown>;
    };
    expect(Object.keys(spec.paths ?? {})).toContain("/runs");
  });
});
