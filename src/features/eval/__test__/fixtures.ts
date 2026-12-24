import { vi } from "vitest";

import type { EvalContextType, EvalSuiteItem } from "../context";
import type {
  EvalCaseItem,
  EvalDetailContextType,
  EvalRunItem,
} from "../context/detail";

export const makeEvalContext = (
  overrides: Partial<EvalContextType> = {},
): EvalContextType => ({
  workspaceSlug: "acme",
  action: null,
  setAction: vi.fn(),
  selectedSuite: null,
  setSelectedSuite: vi.fn(),
  listQuery: {
    data: undefined,
    isLoading: false,
    isError: false,
  } as never,
  createMutation: { mutate: vi.fn(), isPending: false } as never,
  updateMutation: { mutate: vi.fn(), isPending: false } as never,
  deleteMutation: { mutate: vi.fn(), isPending: false } as never,
  ...overrides,
});

export const sampleSuite: EvalSuiteItem = {
  id: "suite-1",
  workspaceId: "ws-1",
  name: "Support reply quality",
  description: "Evaluates support replies",
  systemPrompt: "You are a concise support agent.",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-02T00:00:00Z"),
  caseCount: 4,
};

export const sampleCase = (
  overrides: Partial<EvalCaseItem> = {},
): EvalCaseItem => ({
  id: "case-1",
  suiteId: "suite-1",
  name: "Exact thanks",
  input: '{"mock_output":"Thanks, we\\u0027re on it."}',
  expected: "Thanks, we're on it.",
  grader: "exact",
  graderConfig: {},
  position: 1,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  ...overrides,
});

export const sampleCases: EvalCaseItem[] = [
  sampleCase(),
  sampleCase({
    id: "case-2",
    name: "Contains refund window",
    grader: "contains",
    position: 2,
    expected: "refund within 30 days",
  }),
  sampleCase({
    id: "case-3",
    name: "Not contains cannot help",
    grader: "not_contains",
    position: 3,
    expected: "cannot help",
  }),
  sampleCase({
    id: "case-4",
    name: "JSON verdict",
    grader: "json_field",
    graderConfig: { path: "verdict" },
    position: 4,
    expected: "true",
  }),
];

export const sampleRun = (
  overrides: Partial<EvalRunItem> = {},
): EvalRunItem => ({
  id: "run-1",
  workspaceId: "ws-1",
  suiteId: "suite-1",
  provider: "mock",
  model: "mock-1",
  systemPrompt: "You are a concise support agent.",
  status: "completed",
  passCount: 4,
  failCount: 0,
  total: 4,
  isBaseline: false,
  error: null,
  startedAt: new Date("2026-01-02T00:00:00Z"),
  finishedAt: new Date("2026-01-02T00:00:01Z"),
  ...overrides,
});

export const makeEvalDetailContext = (
  overrides: Partial<EvalDetailContextType> = {},
): EvalDetailContextType => ({
  workspaceSlug: "acme",
  suiteId: "suite-1",
  action: null,
  setAction: vi.fn(),
  selectedCase: null,
  setSelectedCase: vi.fn(),
  suiteQuery: {
    data: {
      ...sampleSuite,
      cases: sampleCases,
      baseline: sampleRun({ id: "baseline-run", isBaseline: true }),
    },
    isLoading: false,
    isError: false,
  } as never,
  runsQuery: {
    data: {
      data: [sampleRun()],
      pagination: { page: 1, limit: 10, total: 1 },
    },
    isLoading: false,
    isError: false,
  } as never,
  upsertCaseMutation: { mutate: vi.fn(), isPending: false } as never,
  deleteCaseMutation: { mutate: vi.fn(), isPending: false } as never,
  reorderMutation: { mutate: vi.fn(), isPending: false } as never,
  updateSuiteMutation: { mutate: vi.fn(), isPending: false } as never,
  runMutation: { mutate: vi.fn(), isPending: false } as never,
  ...overrides,
});
