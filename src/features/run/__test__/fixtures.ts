import { vi } from "vitest";

import type { RunContextType } from "../context";
import type { RunDetail, RunDetailContextType } from "../context/detail";

export const makeRunContext = (
  overrides: Partial<RunContextType> = {},
): RunContextType => ({
  workspaceSlug: "acme",
  listQuery: {
    data: undefined,
    isLoading: false,
    isError: false,
  } as never,
  agents: [],
  ...overrides,
});

export const sampleRun = {
  id: "run-1",
  agentId: "agent-1",
  agentName: "support-agent",
  externalId: "order-123",
  status: "running" as const,
  inputTokens: 120,
  outputTokens: 45,
  costMicroUsd: 1234,
  startedAt: new Date("2026-01-01T00:00:00Z"),
  finishedAt: null,
};

export const sampleRunDetail: RunDetail = {
  id: "run-1",
  workspaceId: "ws-1",
  agentId: "agent-1",
  agentName: "support-agent",
  externalId: "order-123",
  status: "succeeded",
  input: { prompt: "hi" },
  output: { answer: "hello" },
  error: null,
  metadata: {},
  inputTokens: 120,
  outputTokens: 45,
  costMicroUsd: 1234,
  startedAt: new Date("2026-01-01T00:00:00Z"),
  finishedAt: new Date("2026-01-01T00:00:02Z"),
  events: [
    {
      id: "event-1",
      type: "tool_call",
      name: "search_kb",
      payload: { query: "refund", limit: 3 },
      createdAt: new Date("2026-01-01T00:00:01Z"),
    },
    {
      id: "event-2",
      type: "tool_result",
      name: "search_kb",
      payload: { hits: [] },
      createdAt: new Date("2026-01-01T00:00:01.500Z"),
    },
  ],
  pendingApprovals: [
    {
      id: "approval-1",
      runId: "run-1",
      toolName: "send_email",
      arguments: { to: "a@b.c" },
      summary: "Send follow-up",
      status: "pending",
      requestedAt: new Date("2026-01-01T00:00:01Z"),
      expiresAt: new Date("2026-01-02T00:00:01Z"),
    },
  ],
};

export const makeRunDetailContext = (
  overrides: Partial<RunDetailContextType> = {},
): RunDetailContextType => ({
  workspaceSlug: "acme",
  runId: "run-1",
  runQuery: {
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
  } as never,
  ...overrides,
});

export const mockRunRouter = (): {
  mockNavigate: ReturnType<typeof vi.fn>;
} => {
  const mockNavigate = vi.fn();
  return { mockNavigate };
};
