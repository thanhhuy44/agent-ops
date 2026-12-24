import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useState,
} from "react";

import {
  useMutation,
  type UseMutationResult,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";

import { client, orpc } from "@/orpc/client";

import type { EvalSuiteItem } from "./index";

export type EvalGraderName =
  "exact" | "contains" | "not_contains" | "json_field";

export interface EvalCaseItem {
  id: string;
  suiteId: string;
  name: string;
  input: string;
  expected: string;
  grader: EvalGraderName;
  graderConfig: Record<string, unknown>;
  position: number;
  createdAt: Date | string;
}

export interface EvalRunItem {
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
}

export interface EvalSuiteDetail extends EvalSuiteItem {
  cases: EvalCaseItem[];
  baseline: EvalRunItem | null;
}

export type EvalDetailAction =
  null | "create-case" | "update-case" | "delete-case" | "edit-suite";

export interface EvalDetailContextType {
  workspaceSlug: string;
  suiteId: string;
  action: EvalDetailAction;
  setAction: Dispatch<SetStateAction<EvalDetailAction>>;
  selectedCase: EvalCaseItem | null;
  setSelectedCase: Dispatch<SetStateAction<EvalCaseItem | null>>;
  suiteQuery: UseQueryResult<EvalSuiteDetail, Error>;
  runsQuery: UseQueryResult<ListResponse<EvalRunItem[]>, Error>;
  upsertCaseMutation: UseMutationResult<
    EvalCaseItem,
    Error,
    {
      id?: string;
      name: string;
      input: string;
      expected: string;
      grader: EvalGraderName;
      graderConfig: Record<string, unknown>;
    }
  >;
  deleteCaseMutation: UseMutationResult<
    { success: boolean },
    Error,
    { id: string }
  >;
  reorderMutation: UseMutationResult<
    { success: boolean },
    Error,
    { caseIds: string[] }
  >;
  updateSuiteMutation: UseMutationResult<
    EvalSuiteItem,
    Error,
    { name: string; description?: string | null; systemPrompt?: string }
  >;
  runMutation: UseMutationResult<EvalRunItem, Error, void>;
}

const EvalDetailContext = createContext<EvalDetailContextType>(
  {} as EvalDetailContextType,
);

export interface EvalDetailContextProviderProps {
  workspaceSlug: string;
  suiteId: string;
  children?: ReactNode;
}

export const EvalDetailContextProvider = ({
  workspaceSlug,
  suiteId,
  children,
}: EvalDetailContextProviderProps): React.ReactNode => {
  const [action, setAction] = useState<EvalDetailAction>(null);
  const [selectedCase, setSelectedCase] = useState<EvalCaseItem | null>(null);
  const queryClient = useQueryClient();
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/evals/$suiteId",
  });
  const navigate = useNavigate({
    from: "/w/$workspaceSlug/evals/$suiteId",
  });

  const suiteQuery = useQuery(
    orpc.eval.get.queryOptions({
      input: { workspaceSlug, id: suiteId },
    }),
  );

  const runsQuery = useQuery(
    orpc.eval.runs.listBySuite.queryOptions({
      input: {
        workspaceSlug,
        suiteId,
        page: searchParams.page,
        limit: searchParams.limit,
      },
    }),
  );

  const invalidateSuite = () => {
    void queryClient.invalidateQueries({ queryKey: orpc.eval.get.key() });
    void queryClient.invalidateQueries({ queryKey: orpc.eval.list.key() });
  };

  const upsertCaseMutation = useMutation({
    mutationFn: (input: {
      id?: string;
      name: string;
      input: string;
      expected: string;
      grader: EvalGraderName;
      graderConfig: Record<string, unknown>;
    }) =>
      client.eval.cases.upsert({
        workspaceSlug,
        suiteId,
        ...input,
      }),
    onSuccess: () => {
      toast.success("Case saved");
      setAction(null);
      setSelectedCase(null);
      invalidateSuite();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to save case");
    },
  });

  const deleteCaseMutation = useMutation({
    mutationFn: (input: { id: string }) =>
      client.eval.cases.delete({
        workspaceSlug,
        suiteId,
        id: input.id,
      }),
    onSuccess: () => {
      toast.success("Case deleted");
      setAction(null);
      setSelectedCase(null);
      invalidateSuite();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to delete case");
    },
  });

  const reorderMutation = useMutation({
    mutationFn: (input: { caseIds: string[] }) =>
      client.eval.cases.reorder({
        workspaceSlug,
        suiteId,
        caseIds: input.caseIds,
      }),
    onSuccess: () => {
      invalidateSuite();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to reorder cases");
      invalidateSuite();
    },
  });

  const updateSuiteMutation = useMutation({
    mutationFn: (input: {
      name: string;
      description?: string | null;
      systemPrompt?: string;
    }) =>
      client.eval.update({
        workspaceSlug,
        id: suiteId,
        ...input,
      }),
    onSuccess: () => {
      toast.success("Eval suite updated");
      setAction(null);
      invalidateSuite();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to update eval suite");
    },
  });

  const runMutation = useMutation({
    mutationFn: () => client.eval.run({ workspaceSlug, suiteId }),
    onSuccess: (run) => {
      toast.success(
        `Evaluation completed: ${run.passCount}/${run.total} passed`,
      );
      void queryClient.invalidateQueries({
        queryKey: orpc.eval.runs.listBySuite.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.eval.latestPassRate.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.eval.list.key(),
      });
      void navigate({ search: (prev) => ({ ...prev, page: 1 }) });
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to run evaluation");
      void queryClient.invalidateQueries({
        queryKey: orpc.eval.runs.listBySuite.key(),
      });
    },
  });

  return (
    <EvalDetailContext.Provider
      value={{
        workspaceSlug,
        suiteId,
        action,
        setAction,
        selectedCase,
        setSelectedCase,
        suiteQuery,
        runsQuery,
        upsertCaseMutation,
        deleteCaseMutation,
        reorderMutation,
        updateSuiteMutation,
        runMutation,
      }}
    >
      {children}
    </EvalDetailContext.Provider>
  );
};

export const useEvalDetailContext = (): EvalDetailContextType => {
  const context = useContext(EvalDetailContext);
  if (!context) {
    throw new Error(
      "useEvalDetailContext must be used within EvalDetailContextProvider",
    );
  }
  return context;
};
