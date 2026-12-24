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
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";

import { client, orpc } from "@/orpc/client";

export type EvalSuiteAction = null | "create" | "update" | "delete";

export interface EvalSuiteItem {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  systemPrompt: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  caseCount?: number;
}

export interface EvalContextType {
  workspaceSlug: string;
  action: EvalSuiteAction;
  setAction: Dispatch<SetStateAction<EvalSuiteAction>>;
  selectedSuite: EvalSuiteItem | null;
  setSelectedSuite: Dispatch<SetStateAction<EvalSuiteItem | null>>;
  listQuery: UseQueryResult<ListResponse<EvalSuiteItem[]>, Error>;
  createMutation: UseMutationResult<
    EvalSuiteItem,
    Error,
    { name: string; description?: string; systemPrompt?: string }
  >;
  updateMutation: UseMutationResult<
    EvalSuiteItem,
    Error,
    {
      id: string;
      name?: string;
      description?: string | null;
      systemPrompt?: string;
    }
  >;
  deleteMutation: UseMutationResult<
    { success: boolean },
    Error,
    { id: string }
  >;
}

const EvalContext = createContext<EvalContextType>({} as EvalContextType);

export const EvalContextProvider = ({
  children,
}: {
  children?: ReactNode;
}): React.ReactNode => {
  const [action, setAction] = useState<EvalSuiteAction>(null);
  const [selectedSuite, setSelectedSuite] = useState<EvalSuiteItem | null>(
    null,
  );
  const { workspaceSlug } = useParams({
    from: "/_authenicated/w/$workspaceSlug/evals/",
  });
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/evals/",
  });
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const listQuery = useQuery(
    orpc.eval.list.queryOptions({
      input: {
        workspaceSlug,
        page: searchParams.page,
        limit: searchParams.limit,
      },
    }),
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: orpc.eval.list.key() });
  };

  const createMutation = useMutation({
    mutationFn: (input: {
      name: string;
      description?: string;
      systemPrompt?: string;
    }) => client.eval.create({ workspaceSlug, ...input }),
    onSuccess: (created) => {
      toast.success("Eval suite created");
      setAction(null);
      setSelectedSuite(null);
      invalidate();
      void navigate({
        to: "/w/$workspaceSlug/evals/$suiteId",
        params: { workspaceSlug, suiteId: created.id },
      });
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to create eval suite");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: {
      id: string;
      name?: string;
      description?: string | null;
      systemPrompt?: string;
    }) => client.eval.update({ workspaceSlug, ...input }),
    onSuccess: () => {
      toast.success("Eval suite updated");
      setAction(null);
      setSelectedSuite(null);
      invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to update eval suite");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (input: { id: string }) =>
      client.eval.delete({ workspaceSlug, id: input.id }),
    onSuccess: () => {
      toast.success("Eval suite deleted");
      setAction(null);
      setSelectedSuite(null);
      invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to delete eval suite");
    },
  });

  return (
    <EvalContext.Provider
      value={{
        workspaceSlug,
        action,
        setAction,
        selectedSuite,
        setSelectedSuite,
        listQuery,
        createMutation,
        updateMutation,
        deleteMutation,
      }}
    >
      {children}
    </EvalContext.Provider>
  );
};

export const useEvalContext = (): EvalContextType => {
  const context = useContext(EvalContext);
  if (!context) {
    throw new Error("useEvalContext must be used within EvalContextProvider");
  }
  return context;
};
