import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { runEvents, runs } from "@/db/schema";
import { handleIngestionRequest } from "@/lib/api/ingestion-handler";
import { createTestSession, makeRouterClient, resetDb } from "@/test/db";

interface Fixture {
  workspaceSlug: string;
  apiKey: string;
  agentId: string;
  otherClient: ReturnType<typeof makeRouterClient>;
  otherWorkspaceSlug: string;
  otherApiKey: string;
}

const setup = async (): Promise<Fixture> => {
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

  const otherSession = await createTestSession(
    "Other",
    `other-${crypto.randomUUID()}@example.com`,
  );
  const otherClient = makeRouterClient(otherSession.headers);
  const otherWorkspaces = await otherClient.workspace.listMine();
  const otherWorkspaceSlug = otherWorkspaces[0]?.slug ?? "";
  const otherAgent = await otherClient.agent.create({
    workspaceSlug: otherWorkspaceSlug,
    name: "other-agent",
  });

  return {
    workspaceSlug,
    apiKey: created.apiKey,
    agentId: created.agent.id,
    otherClient,
    otherWorkspaceSlug,
    otherApiKey: otherAgent.apiKey,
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

const createRun = async (apiKey: string): Promise<string> => {
  const response = await postJson("/runs", apiKey, { input: { goal: "test" } });
  expect(response.status).toBe(201);
  const body = (await response.json()) as { id: string };
  return body.id;
};

describe("ingestion events and finish", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("appends all event types with payload and validates tool names", async () => {
    const fixture = await setup();
    const runId = await createRun(fixture.apiKey);

    const message = await postJson(`/runs/${runId}/events`, fixture.apiKey, {
      type: "message",
      payload: { text: "hello" },
    });
    expect(message.status).toBe(201);
    const messageBody = (await message.json()) as {
      id: string;
      createdAt: string;
    };
    expect(new Date(messageBody.createdAt).toISOString()).toBe(
      messageBody.createdAt,
    );

    const toolCall = await postJson(`/runs/${runId}/events`, fixture.apiKey, {
      type: "tool_call",
      name: "search",
      payload: { query: "refunds" },
    });
    expect(toolCall.status).toBe(201);

    const toolResult = await postJson(`/runs/${runId}/events`, fixture.apiKey, {
      type: "tool_result",
      name: "search",
      payload: { hits: 2 },
    });
    expect(toolResult.status).toBe(201);

    const errorEvent = await postJson(`/runs/${runId}/events`, fixture.apiKey, {
      type: "error",
    });
    expect(errorEvent.status).toBe(201);

    const rows = await db
      .select()
      .from(runEvents)
      .where(eq(runEvents.runId, runId));
    expect(rows).toHaveLength(4);
    expect(rows.map((row) => row.type).sort()).toEqual(
      ["error", "message", "tool_call", "tool_result"].sort(),
    );
    const errorRow = rows.find((row) => row.type === "error");
    expect(errorRow?.payload).toEqual({});

    const missingName = await postJson(
      `/runs/${runId}/events`,
      fixture.apiKey,
      { type: "tool_call", payload: {} },
    );
    expect(missingName.status).toBe(422);
    await expect(missingName.json()).resolves.toMatchObject({
      error: { code: "validation_error" },
    });

    const emptyName = await postJson(`/runs/${runId}/events`, fixture.apiKey, {
      type: "tool_result",
      name: "   ",
    });
    expect(emptyName.status).toBe(422);

    const badType = await postJson(`/runs/${runId}/events`, fixture.apiKey, {
      type: "unknown",
    });
    expect(badType.status).toBe(422);
  });

  it("rejects events with oversized payloads and mismatched agents / terminal runs", async () => {
    const fixture = await setup();
    const runId = await createRun(fixture.apiKey);

    const tooBig = await postJson(`/runs/${runId}/events`, fixture.apiKey, {
      type: "message",
      payload: { data: "x".repeat(70 * 1024) },
    });
    expect(tooBig.status).toBe(413);
    await expect(tooBig.json()).resolves.toMatchObject({
      error: { code: "payload_too_large" },
    });

    const unknownRun = await postJson(
      `/runs/${crypto.randomUUID()}/events`,
      fixture.apiKey,
      { type: "message" },
    );
    expect(unknownRun.status).toBe(404);
    await expect(unknownRun.json()).resolves.toMatchObject({
      error: { code: "not_found" },
    });

    const mismatched = await postJson(
      `/runs/${runId}/events`,
      fixture.otherApiKey,
      { type: "message" },
    );
    expect(mismatched.status).toBe(404);

    const finished = await postJson(`/runs/${runId}/finish`, fixture.apiKey, {
      status: "succeeded",
      output: { ok: true },
    });
    expect(finished.status).toBe(200);

    const afterFinish = await postJson(
      `/runs/${runId}/events`,
      fixture.apiKey,
      { type: "message" },
    );
    expect(afterFinish.status).toBe(409);
    await expect(afterFinish.json()).resolves.toMatchObject({
      error: { code: "run_finished" },
    });
  });

  it("finishes a run with output, usage, idempotency and conflict handling", async () => {
    const fixture = await setup();
    const runId = await createRun(fixture.apiKey);

    const finished = await postJson(`/runs/${runId}/finish`, fixture.apiKey, {
      status: "succeeded",
      output: { answer: 42 },
      usage: { inputTokens: 10, outputTokens: 20, costMicroUsd: 1234 },
    });
    expect(finished.status).toBe(200);
    const body = (await finished.json()) as {
      id: string;
      status: string;
      finishedAt: string;
    };
    expect(body.status).toBe("succeeded");
    expect(new Date(body.finishedAt).toISOString()).toBe(body.finishedAt);

    const [stored] = await db.select().from(runs).where(eq(runs.id, runId));
    expect(stored?.status).toBe("succeeded");
    expect(stored?.output).toEqual({ answer: 42 });
    expect(stored?.inputTokens).toBe(10);
    expect(stored?.outputTokens).toBe(20);
    expect(stored?.costMicroUsd).toBe(1234);
    expect(stored?.finishedAt?.toISOString()).toBe(body.finishedAt);

    const replay = await postJson(`/runs/${runId}/finish`, fixture.apiKey, {
      status: "succeeded",
    });
    expect(replay.status).toBe(200);
    const replayBody = (await replay.json()) as { finishedAt: string };
    expect(replayBody.finishedAt).toBe(body.finishedAt);

    const conflict = await postJson(`/runs/${runId}/finish`, fixture.apiKey, {
      status: "failed",
      error: "too late",
    });
    expect(conflict.status).toBe(409);
    await expect(conflict.json()).resolves.toMatchObject({
      error: { code: "run_already_finished" },
    });
  });

  it("finishes failed runs and validates output/error exclusivity and usage", async () => {
    const fixture = await setup();
    const runId = await createRun(fixture.apiKey);

    const successWithError = await postJson(
      `/runs/${runId}/finish`,
      fixture.apiKey,
      { status: "succeeded", error: "nope" },
    );
    expect(successWithError.status).toBe(422);

    const failedWithOutput = await postJson(
      `/runs/${runId}/finish`,
      fixture.apiKey,
      { status: "failed", output: { bad: true } },
    );
    expect(failedWithOutput.status).toBe(422);

    const negativeUsage = await postJson(
      `/runs/${runId}/finish`,
      fixture.apiKey,
      { status: "succeeded", usage: { inputTokens: -1 } },
    );
    expect(negativeUsage.status).toBe(422);

    const mismatched = await postJson(
      `/runs/${runId}/finish`,
      fixture.otherApiKey,
      { status: "failed", error: "x" },
    );
    expect(mismatched.status).toBe(404);

    const failed = await postJson(`/runs/${runId}/finish`, fixture.apiKey, {
      status: "failed",
      error: "Tool exploded",
      usage: { inputTokens: 3 },
    });
    expect(failed.status).toBe(200);
    const [stored] = await db.select().from(runs).where(eq(runs.id, runId));
    expect(stored?.status).toBe("failed");
    expect(stored?.error).toBe("Tool exploded");
    expect(stored?.output).toBeNull();
    expect(stored?.inputTokens).toBe(3);
  });

  it("returns 404 for finishing an unknown run", async () => {
    const fixture = await setup();
    const response = await postJson(
      `/runs/${crypto.randomUUID()}/finish`,
      fixture.apiKey,
      { status: "succeeded" },
    );
    expect(response.status).toBe(404);
  });
});
