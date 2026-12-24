import { createContext, type ReactNode, useContext } from "react";

import {
  useMutation,
  type UseMutationResult,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { toast } from "sonner";

import { client, orpc } from "@/orpc/client";

export interface EvalRunRow {
  id: string;
  workspaceId: string;
  suiteId: string;
  provider: string;
  model: string | null;
  systemPrompt: string;
  status: "running" | "completed" | "failed";
  passCount: number;
  failCount: number;
  total: number;
  isBaseline: boolean;
  error: string | null;
  startedAt: Date | string;
  finishedAt: Date | string | null;
  suiteName: string;
}

export interface EvalResultRow {
  id: string;
  evalRunId: string;
  caseId: string | null;
  caseName: string;
  input: string;
  expected: string;
  grader: "exact" | "contains" | "not_contains" | "json_field";
  actualOutput: string | null;
  status: "pass" | "fail";
  reason: string | null;
  latencyMs: number;
}

export interface EvalRunDetailData {
  run: EvalRunRow;
  results: EvalResultRow[];
  baseline: Omit<EvalRunRow, "suiteName"> | null;
}

export interface EvalRunContextType {
  workspaceSlug: string;
  evalRunId: string;
  runQuery: UseQueryResult<EvalRunDetailData, Error>;
  baselineMutation: UseMutationResult<
    Omit<EvalRunRow, "suiteName">,
    Error,
    void
  >;
}

const EvalRunContext = createContext<EvalRunContextType>(
  {} as EvalRunContextType,
);

export const EvalRunContextProvider = ({
  workspaceSlug,
  evalRunId,
  children,
}: {
  workspaceSlug: string;
  evalRunId: string;
  children?: ReactNode;
}): React.ReactNode => {
  const queryClient = useQueryClient();

  const runQuery = useQuery(
    orpc.eval.runs.getRun.queryOptions({
      input: { workspaceSlug, evalRunId },
    }),
  );

  const baselineMutation = useMutation({
    mutationFn: () =>
      client.eval.runs.setBaseline({ workspaceSlug, evalRunId }),
    onSuccess: () => {
      toast.success("Baseline updated");
      void queryClient.invalidateQueries({
        queryKey: orpc.eval.runs.getRun.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.eval.runs.listBySuite.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.eval.get.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.eval.latestPassRate.key(),
      });
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to set baseline");
    },
  });

  return (
    <EvalRunContext.Provider
      value={{ workspaceSlug, evalRunId, runQuery, baselineMutation }}
    >
      {children}
    </EvalRunContext.Provider>
  );
};

export const useEvalRunContext = (): EvalRunContextType => {
  const context = useContext(EvalRunContext);
  if (!context) {
    throw new Error(
      "useEvalRunContext must be used within EvalRunContextProvider",
    );
  }
  return context;
};
