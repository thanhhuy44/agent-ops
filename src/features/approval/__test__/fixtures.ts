import { vi } from "vitest";

import type { ApprovalContextType, ApprovalItem } from "../context";

export const makeApprovalContext = (
  overrides: Partial<ApprovalContextType> = {},
): ApprovalContextType => ({
  workspaceSlug: "acme",
  tab: "pending",
  action: null,
  setAction: vi.fn(),
  selectedApproval: null,
  setSelectedApproval: vi.fn(),
  listQuery: {
    data: undefined,
    isLoading: false,
    isError: false,
  } as never,
  decideMutation: {
    mutate: vi.fn(),
    isPending: false,
  } as never,
  ...overrides,
});

export const samplePendingApproval: ApprovalItem = {
  id: "approval-1",
  runId: "run-1",
  toolName: "send_email",
  arguments: { to: "customer@example.com", subject: "Refund" },
  summary: "Send refund confirmation",
  status: "pending",
  requestedAt: new Date("2026-01-01T00:00:00Z"),
  expiresAt: new Date("2026-01-02T00:00:00Z"),
  decidedAt: null,
  decidedBy: null,
  decisionReason: null,
  deciderName: null,
  deciderEmail: null,
  runExternalId: "order-123",
  agentName: "support-agent",
};

export const sampleHistoryApproval: ApprovalItem = {
  ...samplePendingApproval,
  id: "approval-2",
  toolName: "delete_file",
  status: "rejected",
  decidedAt: new Date("2026-01-01T01:00:00Z"),
  decidedBy: "user-1",
  decisionReason: "Not allowed by policy",
  deciderName: "Alice",
  deciderEmail: "alice@example.com",
};
