import { createContext, type ReactNode, useContext } from "react";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";

import type { RunItem } from "@/features/run/context";
import { orpc } from "@/orpc/client";

export interface RunStats {
  runningCount: number;
  failed24hCount: number;
}

export interface OverviewContextType {
  workspaceSlug: string;
  statsQuery: UseQueryResult<RunStats, Error>;
  pendingCountQuery: UseQueryResult<number, Error>;
  recentRunsQuery: UseQueryResult<ListResponse<RunItem[]>, Error>;
  latestEvalPassRate: number | null;
  latestEvalLoading: boolean;
}

const OverviewContext = createContext<OverviewContextType>(
  {} as OverviewContextType,
);

export const OverviewContextProvider = ({
  children,
}: {
  children?: ReactNode;
}): React.ReactNode => {
  const { workspaceSlug } = useParams({
    from: "/_authenicated/w/$workspaceSlug/",
  });

  const statsQuery = useQuery(
    orpc.run.stats.queryOptions({ input: { workspaceSlug } }),
  );
  const pendingCountQuery = useQuery(
    orpc.approval.pendingCount.queryOptions({ input: { workspaceSlug } }),
  );
  const recentRunsQuery = useQuery(
    orpc.run.list.queryOptions({
      input: { workspaceSlug, page: 1, limit: 5 },
    }),
  );
  const latestEvalQuery = useQuery(
    orpc.eval.latestPassRate.queryOptions({
      input: { workspaceSlug },
    }),
  );

  return (
    <OverviewContext.Provider
      value={{
        workspaceSlug,
        statsQuery,
        pendingCountQuery,
        recentRunsQuery,
        latestEvalPassRate: latestEvalQuery.data ?? null,
        latestEvalLoading: latestEvalQuery.isLoading,
      }}
    >
      {children}
    </OverviewContext.Provider>
  );
};

export const useOverviewContext = (): OverviewContextType => {
  const context = useContext(OverviewContext);
  if (!context) {
    throw new Error(
      "useOverviewContext must be used within OverviewContextProvider",
    );
  }
  return context;
};
