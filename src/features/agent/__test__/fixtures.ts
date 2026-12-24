import { vi } from "vitest";

import type { AgentContextType } from "../context";

export const makeAgentContext = (
  overrides: Partial<AgentContextType> = {},
): AgentContextType => ({
  workspaceSlug: "acme",
  action: null,
  setAction: vi.fn(),
  selectedAgent: null,
  setSelectedAgent: vi.fn(),
  revealedApiKey: null,
  setRevealedApiKey: vi.fn(),
  listQuery: {
    data: undefined,
    isLoading: false,
    isError: false,
  } as never,
  createMutation: {
    mutate: vi.fn(),
    isPending: false,
  } as never,
  updateMutation: {
    mutate: vi.fn(),
    isPending: false,
  } as never,
  deleteMutation: {
    mutate: vi.fn(),
    isPending: false,
  } as never,
  rotateKeyMutation: {
    mutate: vi.fn(),
    isPending: false,
  } as never,
  revokeKeyMutation: {
    mutate: vi.fn(),
    isPending: false,
  } as never,
  ...overrides,
});
