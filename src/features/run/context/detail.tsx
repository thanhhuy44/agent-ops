import { createContext, type ReactNode, useContext } from "react";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { orpc } from "@/orpc/client";

import type { RunStatus } from "./index";

export interface RunEventItem {
  id: string;
  type: "message" | "tool_call" | "tool_result" | "error";
  name: string | null;
  payload: unknown;
  createdAt: Date | string;
}

export interface PendingApprovalItem {
  id: string;
  runId: string;
  toolName: string;
  arguments: unknown;
  summary: string | null;
  status: "pending" | "approved" | "rejected" | "expired";
  requestedAt: Date | string;
  expiresAt: Date | string;
}

export interface RunDetail {
  id: string;
  workspaceId: string;
  agentId: string;
  agentName: string;
  externalId: string | null;
  status: RunStatus;
  input: unknown;
  output: unknown;
  error: string | null;
  metadata: Record<string, unknown>;
  inputTokens: number | null;
  outputTokens: number | null;
  costMicroUsd: number;
  startedAt: Date | string;
  finishedAt: Date | string | null;
  events: RunEventItem[];
  pendingApprovals: PendingApprovalItem[];
}

export interface RunDetailContextType {
  workspaceSlug: string;
  runId: string;
  runQuery: UseQueryResult<RunDetail, Error>;
}

const RunDetailContext = createContext<RunDetailContextType>(
  {} as RunDetailContextType,
);

export interface RunDetailContextProviderProps {
  workspaceSlug: string;
  runId: string;
  children?: ReactNode;
}

export const RunDetailContextProvider = ({
  workspaceSlug,
  runId,
  children,
}: RunDetailContextProviderProps): React.ReactNode => {
  const runQuery = useQuery({
    ...orpc.run.get.queryOptions({
      input: { workspaceSlug, id: runId },
    }),
    refetchInterval: (query) =>
      query.state.data?.status === "running" ? 3000 : false,
    refetchOnWindowFocus: true,
  });

  return (
    <RunDetailContext.Provider value={{ workspaceSlug, runId, runQuery }}>
      {children}
    </RunDetailContext.Provider>
  );
};

export const useRunDetailContext = (): RunDetailContextType => {
  const context = useContext(RunDetailContext);
  if (!context) {
    throw new Error(
      "useRunDetailContext must be used within RunDetailContextProvider",
    );
  }
  return context;
};
