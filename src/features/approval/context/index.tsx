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
import { useParams, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";

import { client, orpc } from "@/orpc/client";

export type ApprovalTab = "pending" | "history";
export type ApprovalAction = null | "approve" | "reject";

export interface ApprovalItem {
  id: string;
  runId: string;
  toolName: string;
  arguments: unknown;
  summary: string | null;
  status: "pending" | "approved" | "rejected" | "expired";
  requestedAt: Date | string;
  expiresAt: Date | string;
  decidedAt: Date | string | null;
  decidedBy: string | null;
  decisionReason: string | null;
  deciderName: string | null;
  deciderEmail: string | null;
  runExternalId: string | null;
  agentName: string;
}

export interface ApprovalContextType {
  workspaceSlug: string;
  tab: ApprovalTab;
  action: ApprovalAction;
  setAction: Dispatch<SetStateAction<ApprovalAction>>;
  selectedApproval: ApprovalItem | null;
  setSelectedApproval: Dispatch<SetStateAction<ApprovalItem | null>>;
  listQuery: UseQueryResult<ListResponse<ApprovalItem[]>, Error>;
  decideMutation: UseMutationResult<
    { id: string; status: ApprovalItem["status"] },
    Error,
    { id: string; decision: "approved" | "rejected"; reason?: string }
  >;
}

const ApprovalContext = createContext<ApprovalContextType>(
  {} as ApprovalContextType,
);

export const ApprovalContextProvider = ({
  children,
}: {
  children?: ReactNode;
}): React.ReactNode => {
  const [action, setAction] = useState<ApprovalAction>(null);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalItem | null>(
    null,
  );

  const { workspaceSlug } = useParams({
    from: "/_authenicated/w/$workspaceSlug/approvals/",
  });
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/approvals/",
  });
  const queryClient = useQueryClient();
  const tab: ApprovalTab = searchParams.tab;

  const listQuery = useQuery(
    orpc.approval.list.queryOptions({
      input:
        tab === "history"
          ? {
              workspaceSlug,
              page: searchParams.page,
              limit: searchParams.limit,
              history: true,
            }
          : {
              workspaceSlug,
              page: searchParams.page,
              limit: searchParams.limit,
            },
    }),
  );

  const decideMutation = useMutation({
    mutationFn: (input: {
      id: string;
      decision: "approved" | "rejected";
      reason?: string;
    }) => client.approval.decide({ workspaceSlug, ...input }),
    onSuccess: (data) => {
      toast.success(
        data.status === "approved" ? "Approval approved" : "Approval rejected",
      );
      setAction(null);
      setSelectedApproval(null);
      void queryClient.invalidateQueries({
        queryKey: orpc.approval.list.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.approval.pendingCount.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.run.get.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.run.stats.key(),
      });
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to update approval");
      void queryClient.invalidateQueries({
        queryKey: orpc.approval.list.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.approval.pendingCount.key(),
      });
    },
  });

  return (
    <ApprovalContext.Provider
      value={{
        workspaceSlug,
        tab,
        action,
        setAction,
        selectedApproval,
        setSelectedApproval,
        listQuery,
        decideMutation,
      }}
    >
      {children}
    </ApprovalContext.Provider>
  );
};

export const useApprovalContext = (): ApprovalContextType => {
  const context = useContext(ApprovalContext);
  if (!context) {
    throw new Error(
      "useApprovalContext must be used within ApprovalContextProvider",
    );
  }
  return context;
};
