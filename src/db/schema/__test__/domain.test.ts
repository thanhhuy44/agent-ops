import { describe, expect, it } from "vitest";

import {
  agentKeys,
  agents,
  approvals,
  approvalStatusEnum,
  runEvents,
  runEventTypeEnum,
  runs,
  runStatusEnum,
} from "@/db/schema";

describe("agent and run schema", () => {
  it("defines domain enums", () => {
    expect(runStatusEnum.enumValues).toEqual([
      "running",
      "succeeded",
      "failed",
    ]);
    expect(runEventTypeEnum.enumValues).toEqual([
      "message",
      "tool_call",
      "tool_result",
      "error",
    ]);
    expect(approvalStatusEnum.enumValues).toEqual([
      "pending",
      "approved",
      "rejected",
      "expired",
    ]);
  });

  it("exports agents, keys, runs, events and approvals tables", () => {
    expect(agents).toBeDefined();
    expect(agentKeys).toBeDefined();
    expect(runs).toBeDefined();
    expect(runEvents).toBeDefined();
    expect(approvals).toBeDefined();
  });

  it("includes usage and timing fields required by the spec", () => {
    expect(Object.keys(runs)).toEqual(
      expect.arrayContaining([
        "id",
        "workspaceId",
        "agentId",
        "externalId",
        "status",
        "input",
        "output",
        "error",
        "metadata",
        "inputTokens",
        "outputTokens",
        "costMicroUsd",
        "startedAt",
        "finishedAt",
      ]),
    );
    expect(Object.keys(agentKeys)).toEqual(
      expect.arrayContaining([
        "id",
        "agentId",
        "workspaceId",
        "keyPrefix",
        "keyHash",
        "createdAt",
        "lastUsedAt",
        "revokedAt",
      ]),
    );
    expect(Object.keys(approvals)).toEqual(
      expect.arrayContaining([
        "id",
        "workspaceId",
        "runId",
        "toolName",
        "arguments",
        "summary",
        "status",
        "requestedAt",
        "expiresAt",
        "decidedAt",
        "decidedBy",
        "decisionReason",
      ]),
    );
  });
});
