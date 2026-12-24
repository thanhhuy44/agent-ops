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

export type AgentAction =
  null | "create" | "update" | "delete" | "rotate" | "revoke" | "show-key";

export interface AgentKeyInfo {
  keyPrefix: string;
  lastUsedAt: Date | string | null;
  revokedAt: Date | string | null;
  createdAt: Date | string;
}

export interface AgentItem {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  key: AgentKeyInfo | null;
}

export interface AgentContextType {
  workspaceSlug: string;
  action: AgentAction;
  setAction: Dispatch<SetStateAction<AgentAction>>;
  selectedAgent: AgentItem | null;
  setSelectedAgent: Dispatch<SetStateAction<AgentItem | null>>;
  revealedApiKey: string | null;
  setRevealedApiKey: Dispatch<SetStateAction<string | null>>;
  listQuery: UseQueryResult<ListResponse<AgentItem[]>, Error>;
  createMutation: UseMutationResult<
    { apiKey: string },
    Error,
    { name: string; description?: string }
  >;
  updateMutation: UseMutationResult<
    { id: string; name: string; description: string | null },
    Error,
    { id: string; name?: string; description?: string | null }
  >;
  deleteMutation: UseMutationResult<
    { success: boolean },
    Error,
    { id: string }
  >;
  rotateKeyMutation: UseMutationResult<
    { apiKey: string },
    Error,
    { id: string }
  >;
  revokeKeyMutation: UseMutationResult<
    { success: boolean },
    Error,
    { id: string }
  >;
}

const AgentContext = createContext<AgentContextType>({} as AgentContextType);

export const AgentContextProvider = ({
  children,
}: {
  children?: ReactNode;
}): React.ReactNode => {
  const [action, setAction] = useState<AgentAction>(null);
  const [selectedAgent, setSelectedAgent] = useState<AgentItem | null>(null);
  const [revealedApiKey, setRevealedApiKey] = useState<string | null>(null);

  const { workspaceSlug } = useParams({
    from: "/_authenicated/w/$workspaceSlug/agents/",
  });
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/agents/",
  });
  const queryClient = useQueryClient();

  const listQuery = useQuery(
    orpc.agent.list.queryOptions({
      input: {
        workspaceSlug,
        page: searchParams.page,
        limit: searchParams.limit,
        search: searchParams.q,
      },
    }),
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: orpc.agent.list.key() });
  };

  const createMutation = useMutation({
    mutationFn: (input: { name: string; description?: string }) =>
      client.agent.create({ workspaceSlug, ...input }),
    onSuccess: (data) => {
      toast.success("Agent created — copy the API key now");
      setRevealedApiKey(data.apiKey);
      setSelectedAgent(null);
      setAction("show-key");
      invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to create agent");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: {
      id: string;
      name?: string;
      description?: string | null;
    }) => client.agent.update({ workspaceSlug, ...input }),
    onSuccess: () => {
      toast.success("Agent updated");
      setAction(null);
      setSelectedAgent(null);
      invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to update agent");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (input: { id: string }) =>
      client.agent.delete({ workspaceSlug, ...input }),
    onSuccess: () => {
      toast.success("Agent deleted");
      setAction(null);
      setSelectedAgent(null);
      invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to delete agent");
    },
  });

  const rotateKeyMutation = useMutation({
    mutationFn: (input: { id: string }) =>
      client.agent.rotateKey({ workspaceSlug, ...input }),
    onSuccess: (data) => {
      toast.success("API key rotated — copy the new key now");
      setRevealedApiKey(data.apiKey);
      setAction("show-key");
      invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to rotate API key");
    },
  });

  const revokeKeyMutation = useMutation({
    mutationFn: (input: { id: string }) =>
      client.agent.revokeKey({ workspaceSlug, ...input }),
    onSuccess: () => {
      toast.success("API key revoked");
      setAction(null);
      setSelectedAgent(null);
      invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to revoke API key");
    },
  });

  return (
    <AgentContext.Provider
      value={{
        workspaceSlug,
        action,
        setAction,
        selectedAgent,
        setSelectedAgent,
        revealedApiKey,
        setRevealedApiKey,
        listQuery,
        createMutation,
        updateMutation,
        deleteMutation,
        rotateKeyMutation,
        revokeKeyMutation,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
};

export const useAgentContext = (): AgentContextType => {
  const context = useContext(AgentContext);
  if (!context) {
    throw new Error("useAgentContext must be used within AgentContextProvider");
  }
  return context;
};
