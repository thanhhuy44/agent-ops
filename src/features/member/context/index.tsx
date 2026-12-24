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
import { useParams } from "@tanstack/react-router";
import { toast } from "sonner";

import type { WorkspaceRole } from "@/db/schema";
import { client, orpc } from "@/orpc/client";

export type MemberAction = null | "create-invite" | "remove" | "show-invite";

export interface MemberItem {
  userId: string;
  role: WorkspaceRole;
  createdAt: Date | string;
  name: string;
  email: string;
}

export interface InviteItem {
  id: string;
  role: "admin" | "member";
  expiresAt: Date | string;
  createdAt: Date | string;
  creatorName: string;
  creatorEmail: string;
  expired: boolean;
}

export interface WorkspaceInfo {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  createdAt: Date | string;
}

export interface RevealedInvite {
  url: string;
  role: "admin" | "member";
  expiresAt: Date | string;
}

export interface MemberContextType {
  workspaceSlug: string;
  action: MemberAction;
  setAction: Dispatch<SetStateAction<MemberAction>>;
  selectedMember: MemberItem | null;
  setSelectedMember: Dispatch<SetStateAction<MemberItem | null>>;
  revealedInvite: RevealedInvite | null;
  setRevealedInvite: Dispatch<SetStateAction<RevealedInvite | null>>;
  workspaceQuery: UseQueryResult<WorkspaceInfo, Error>;
  membersQuery: UseQueryResult<MemberItem[], Error>;
  invitesQuery: UseQueryResult<InviteItem[], Error>;
  createInviteMutation: UseMutationResult<
    RevealedInvite,
    Error,
    { role: "admin" | "member" }
  >;
  revokeInviteMutation: UseMutationResult<
    { success: boolean },
    Error,
    { inviteId: string }
  >;
  removeMemberMutation: UseMutationResult<
    { success: boolean },
    Error,
    { userId: string }
  >;
}

const MemberContext = createContext<MemberContextType>({} as MemberContextType);

export const MemberContextProvider = ({
  children,
}: {
  children?: ReactNode;
}): React.ReactNode => {
  const [action, setAction] = useState<MemberAction>(null);
  const [selectedMember, setSelectedMember] = useState<MemberItem | null>(null);
  const [revealedInvite, setRevealedInvite] = useState<RevealedInvite | null>(
    null,
  );
  const { workspaceSlug } = useParams({
    from: "/_authenicated/w/$workspaceSlug/members/",
  });
  const queryClient = useQueryClient();

  const workspaceQuery = useQuery(
    orpc.workspace.getBySlug.queryOptions({
      input: { slug: workspaceSlug },
    }),
  );
  const membersQuery = useQuery(
    orpc.member.list.queryOptions({ input: { workspaceSlug } }),
  );
  const invitesQuery = useQuery(
    orpc.member.invite.list.queryOptions({ input: { workspaceSlug } }),
  );

  const invalidateInvites = () => {
    void queryClient.invalidateQueries({
      queryKey: orpc.member.invite.list.key(),
    });
  };

  const invalidateMembers = () => {
    void queryClient.invalidateQueries({
      queryKey: orpc.member.list.key(),
    });
  };

  const createInviteMutation = useMutation({
    mutationFn: (input: { role: "admin" | "member" }) =>
      client.member.invite.create({ workspaceSlug, role: input.role }),
    onSuccess: (data) => {
      toast.success("Invite link created — copy it now");
      setRevealedInvite({
        url: data.url,
        role: data.role,
        expiresAt: data.expiresAt,
      });
      setAction("show-invite");
      invalidateInvites();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to create invite");
    },
  });

  const revokeInviteMutation = useMutation({
    mutationFn: (input: { inviteId: string }) =>
      client.member.invite.revoke({
        workspaceSlug,
        inviteId: input.inviteId,
      }),
    onSuccess: () => {
      toast.success("Invite revoked");
      invalidateInvites();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to revoke invite");
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (input: { userId: string }) =>
      client.member.remove({ workspaceSlug, userId: input.userId }),
    onSuccess: () => {
      toast.success("Member removed");
      setAction(null);
      setSelectedMember(null);
      invalidateMembers();
    },
    onError: (error) => {
      toast.error(error.message ?? "Failed to remove member");
    },
  });

  return (
    <MemberContext.Provider
      value={{
        workspaceSlug,
        action,
        setAction,
        selectedMember,
        setSelectedMember,
        revealedInvite,
        setRevealedInvite,
        workspaceQuery,
        membersQuery,
        invitesQuery,
        createInviteMutation,
        revokeInviteMutation,
        removeMemberMutation,
      }}
    >
      {children}
    </MemberContext.Provider>
  );
};

export const useMemberContext = (): MemberContextType => {
  const context = useContext(MemberContext);
  if (!context) {
    throw new Error(
      "useMemberContext must be used within MemberContextProvider",
    );
  }
  return context;
};
