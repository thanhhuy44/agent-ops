import { createContext, type ReactNode, useContext } from "react";

import {
  useMutation,
  type UseMutationResult,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useParams, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { client, orpc } from "@/orpc/client";

export interface WorkspaceDetail {
  id: string;
  name: string;
  slug: string;
  role: "owner" | "admin" | "member";
  createdAt: Date | string;
}

export interface SettingsContextType {
  workspaceSlug: string;
  workspaceQuery: UseQueryResult<WorkspaceDetail, Error>;
  renameMutation: UseMutationResult<
    { id: string; name: string; slug: string; createdAt: Date | string },
    Error,
    { name: string }
  >;
}

const SettingsContext = createContext<SettingsContextType>(
  {} as SettingsContextType,
);

export const SettingsContextProvider = ({
  children,
}: {
  children?: ReactNode;
}): React.ReactNode => {
  const { workspaceSlug } = useParams({
    from: "/_authenicated/w/$workspaceSlug/settings/",
  });
  const queryClient = useQueryClient();
  const router = useRouter();

  const workspaceQuery = useQuery(
    orpc.workspace.getBySlug.queryOptions({
      input: { slug: workspaceSlug },
    }),
  );

  const renameMutation = useMutation({
    mutationFn: (input: { name: string }) =>
      client.workspace.rename({ workspaceSlug, name: input.name }),
    onSuccess: () => {
      toast.success("Workspace renamed");
      void queryClient.invalidateQueries({
        queryKey: orpc.workspace.getBySlug.key(),
      });
      void queryClient.invalidateQueries({
        queryKey: orpc.workspace.listMine.key(),
      });
      void router.invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to rename workspace");
    },
  });

  return (
    <SettingsContext.Provider
      value={{ workspaceSlug, workspaceQuery, renameMutation }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettingsContext = (): SettingsContextType => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error(
      "useSettingsContext must be used within SettingsContextProvider",
    );
  }
  return context;
};
