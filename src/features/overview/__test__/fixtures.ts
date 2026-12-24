import type { OverviewContextType } from "../context";

export const makeOverviewContext = (
  overrides: Partial<OverviewContextType> = {},
): OverviewContextType => ({
  workspaceSlug: "acme",
  statsQuery: {
    data: { runningCount: 0, failed24hCount: 0 },
    isLoading: false,
    isError: false,
  } as never,
  pendingCountQuery: {
    data: 0,
    isLoading: false,
    isError: false,
  } as never,
  recentRunsQuery: {
    data: { data: [], pagination: { page: 1, limit: 5, total: 0 } },
    isLoading: false,
    isError: false,
  } as never,
  latestEvalPassRate: null,
  latestEvalLoading: false,
  ...overrides,
});
