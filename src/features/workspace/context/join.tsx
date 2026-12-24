import { createContext, type ReactNode, useContext } from "react";

import {
  useMutation,
  type UseMutationResult,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { client, orpc } from "@/orpc/client";

export interface InvitePreview {
  workspaceName: string;
  workspaceSlug: string;
  role: "admin" | "member";
  expiresAt: Date | string;
}

export interface JoinedWorkspace {
  workspaceId: string;
  slug: string;
  name: string;
  role: "owner" | "admin" | "member";
}

export interface JoinContextType {
  token: string;
  previewQuery: UseQueryResult<InvitePreview, Error>;
  acceptMutation: UseMutationResult<JoinedWorkspace, Error, void>;
}

const JoinContext = createContext<JoinContextType>({} as JoinContextType);

export const JoinContextProvider = ({
  token,
  children,
}: {
  token: string;
  children?: ReactNode;
}): React.ReactNode => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const previewQuery = useQuery({
    ...orpc.member.invite.preview.queryOptions({
      input: { token },
    }),
    retry: false,
  });

  const acceptMutation = useMutation({
    mutationFn: () => client.member.invite.accept({ token }),
    onSuccess: (joined) => {
      toast.success(`Joined ${joined.name}`);
      void queryClient.invalidateQueries({
        queryKey: orpc.workspace.listMine.key(),
      });
      void navigate({
        to: "/w/$workspaceSlug",
        params: { workspaceSlug: joined.slug },
      });
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to accept invite");
    },
  });

  return (
    <JoinContext.Provider value={{ token, previewQuery, acceptMutation }}>
      {children}
    </JoinContext.Provider>
  );
};

export const useJoinContext = (): JoinContextType => {
  const context = useContext(JoinContext);
  if (!context) {
    throw new Error("useJoinContext must be used within JoinContextProvider");
  }
  return context;
};
