import { vi } from "vitest";

import type {
  InviteItem,
  MemberContextType,
  MemberItem,
  WorkspaceInfo,
} from "../context";

export const ownerMember: MemberItem = {
  userId: "user-1",
  role: "owner",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  name: "Alice Owner",
  email: "alice@example.com",
};

export const adminMember: MemberItem = {
  userId: "user-2",
  role: "admin",
  createdAt: new Date("2026-01-02T00:00:00Z"),
  name: "Bob Admin",
  email: "bob@example.com",
};

export const regularMember: MemberItem = {
  userId: "user-3",
  role: "member",
  createdAt: new Date("2026-01-03T00:00:00Z"),
  name: "Carol Member",
  email: "carol@example.com",
};

export const sampleWorkspace: WorkspaceInfo = {
  id: "ws-1",
  name: "Acme",
  slug: "acme",
  role: "owner",
  createdAt: new Date("2026-01-01T00:00:00Z"),
};

export const sampleInvite: InviteItem = {
  id: "invite-1",
  role: "member",
  expiresAt: new Date("2027-01-01T00:00:00Z"),
  createdAt: new Date("2026-01-01T00:00:00Z"),
  creatorName: "Alice Owner",
  creatorEmail: "alice@example.com",
  expired: false,
};

export const makeMemberContext = (
  overrides: Partial<MemberContextType> = {},
): MemberContextType => ({
  workspaceSlug: "acme",
  action: null,
  setAction: vi.fn(),
  selectedMember: null,
  setSelectedMember: vi.fn(),
  revealedInvite: null,
  setRevealedInvite: vi.fn(),
  workspaceQuery: {
    data: sampleWorkspace,
    isLoading: false,
    isError: false,
  } as never,
  membersQuery: {
    data: [ownerMember, adminMember, regularMember],
    isLoading: false,
    isError: false,
  } as never,
  invitesQuery: {
    data: [sampleInvite],
    isLoading: false,
    isError: false,
  } as never,
  createInviteMutation: { mutate: vi.fn(), isPending: false } as never,
  revokeInviteMutation: { mutate: vi.fn(), isPending: false } as never,
  removeMemberMutation: { mutate: vi.fn(), isPending: false } as never,
  ...overrides,
});
