import { createContext, type ReactNode, useContext } from "react";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useParams, useSearch } from "@tanstack/react-router";

import { orpc } from "@/orpc/client";

export type RunStatus = "running" | "succeeded" | "failed";

export interface RunItem {
  id: string;
  agentId: string;
  agentName: string;
  externalId: string | null;
  status: RunStatus;
  inputTokens: number | null;
  outputTokens: number | null;
  costMicroUsd: number;
  startedAt: Date | string;
  finishedAt: Date | string | null;
}

export interface RunAgentOption {
  id: string;
  name: string;
}

export interface RunContextType {
  workspaceSlug: string;
  listQuery: UseQueryResult<ListResponse<RunItem[]>, Error>;
  agents: RunAgentOption[];
}

const RunContext = createContext<RunContextType>({} as RunContextType);

export const RunContextProvider = ({
  children,
}: {
  children?: ReactNode;
}): React.ReactNode => {
  const { workspaceSlug } = useParams({
    from: "/_authenicated/w/$workspaceSlug/runs/",
  });
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/runs/",
  });

  const listQuery = useQuery({
    ...orpc.run.list.queryOptions({
      input: {
        workspaceSlug,
        page: searchParams.page,
        limit: searchParams.limit,
        status: searchParams.status,
        agentId: searchParams.agentId,
        search: searchParams.q,
      },
    }),
    refetchInterval: (query) => {
      const data = query.state.data;
      return data?.data.some((run) => run.status === "running") ? 5000 : false;
    },
  });

  const agentsQuery = useQuery(
    orpc.agent.list.queryOptions({
      input: { workspaceSlug, page: 1, limit: 100 },
    }),
  );

  const agents: RunAgentOption[] = (agentsQuery.data?.data ?? []).map(
    (agent) => ({ id: agent.id, name: agent.name }),
  );

  return (
    <RunContext.Provider value={{ workspaceSlug, listQuery, agents }}>
      {children}
    </RunContext.Provider>
  );
};

export const useRunContext = (): RunContextType => {
  const context = useContext(RunContext);
  if (!context) {
    throw new Error("useRunContext must be used within RunContextProvider");
  }
  return context;
};
