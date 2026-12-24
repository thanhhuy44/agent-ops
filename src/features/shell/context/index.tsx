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
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import type { WorkspaceRole } from "@/db/schema";
import { authClient } from "@/lib/auth/client";
import { orpc } from "@/orpc/client";

export type ShellAction = null | "create-workspace";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
}

export interface ShellWorkspace {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
}

export interface WorkspaceListItem {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  createdAt: Date;
}

export interface ShellContextType {
  user: ShellUser;
  workspace: ShellWorkspace;
  action: ShellAction;
  setAction: Dispatch<SetStateAction<ShellAction>>;
  workspacesQuery: UseQueryResult<WorkspaceListItem[], Error>;
  createWorkspaceMutation: UseMutationResult<
    WorkspaceListItem,
    Error,
    { name: string }
  >;
  pendingCountQuery: UseQueryResult<number, Error>;
  logoutMutation: UseMutationResult<void, Error, void>;
}

const ShellContext = createContext<ShellContextType>({} as ShellContextType);

export interface ShellContextProviderProps {
  user: ShellUser;
  workspace: ShellWorkspace;
  children?: ReactNode;
}

export const ShellContextProvider = ({
  user,
  workspace,
  children,
}: ShellContextProviderProps): React.ReactNode => {
  const [action, setAction] = useState<ShellAction>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const workspacesQuery = useQuery(orpc.workspace.listMine.queryOptions());
  const pendingCountQuery = useQuery({
    ...orpc.approval.pendingCount.queryOptions({
      input: { workspaceSlug: workspace.slug },
    }),
    refetchInterval: 10_000,
  });

  const createWorkspaceMutation = useMutation(
    orpc.workspace.create.mutationOptions({
      onSuccess: (created) => {
        toast.success("Workspace created");
        setAction(null);
        void queryClient.invalidateQueries({
          queryKey: orpc.workspace.listMine.key(),
        });
        void navigate({
          to: "/w/$workspaceSlug",
          params: { workspaceSlug: created.slug },
        });
      },
      onError: (error) => {
        toast.error(error.message ?? "Failed to create workspace");
      },
    }),
  );

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signOut();
      if (error) {
        throw new Error(error.message ?? "Failed to sign out");
      }
    },
    onSuccess: () => {
      queryClient.clear();
      toast.success("Signed out");
      void navigate({ to: "/login" });
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to sign out");
    },
  });

  return (
    <ShellContext.Provider
      value={{
        user,
        workspace,
        action,
        setAction,
        workspacesQuery,
        createWorkspaceMutation,
        pendingCountQuery,
        logoutMutation,
      }}
    >
      {children}
    </ShellContext.Provider>
  );
};

export const useShellContext = (): ShellContextType => {
  const context = useContext(ShellContext);
  if (!context) {
    throw new Error(
      "useShellContext must be used within a ShellContextProvider",
    );
  }
  return context;
};
