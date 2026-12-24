import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MemberHeader } from "../components/header";
import { InvitesSection } from "../components/invites-section";
import { MembersTable } from "../components/members-table";
import * as ContextModule from "../context";
import {
  adminMember,
  makeMemberContext,
  ownerMember,
  regularMember,
  sampleInvite,
} from "./fixtures";

describe("Member components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("header shows invite action for owners/admins only", async () => {
    const user = userEvent.setup();
    const context = makeMemberContext();
    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(context);
    render(<MemberHeader />);
    await user.click(screen.getByRole("button", { name: /invite member/i }));
    expect(context.setAction).toHaveBeenCalledWith("create-invite");

    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(
      makeMemberContext({
        workspaceQuery: {
          data: { ...context.workspaceQuery.data!, role: "member" },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    cleanup();
    render(<MemberHeader />);
    expect(
      screen.queryByRole("button", { name: /invite member/i }),
    ).not.toBeInTheDocument();
  });

  it("members table renders states, role-based remove actions and pagination", async () => {
    const user = userEvent.setup();
    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(
      makeMemberContext({
        membersQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    const { rerender } = render(<MembersTable />);
    expect(screen.getByText("Loading members...")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(
      makeMemberContext({
        membersQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    rerender(<MembersTable />);
    expect(screen.getByText("Failed to load members.")).toBeInTheDocument();

    const context = makeMemberContext();
    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(context);
    rerender(<MembersTable />);
    expect(screen.getByText("Alice Owner")).toBeInTheDocument();
    expect(screen.getByText("Owner")).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(2);

    await user.click(screen.getAllByRole("button", { name: "Remove" })[0]);
    expect(context.setSelectedMember).toHaveBeenCalledWith(adminMember);
    expect(context.setAction).toHaveBeenCalledWith("remove");

    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(
      makeMemberContext({
        workspaceQuery: {
          data: { ...context.workspaceQuery.data!, role: "admin" },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    rerender(<MembersTable />);
    expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(1);

    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(
      makeMemberContext({
        workspaceQuery: {
          data: { ...context.workspaceQuery.data!, role: "member" },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    rerender(<MembersTable />);
    expect(
      screen.queryByRole("button", { name: "Remove" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(regularMember.email)).toBeInTheDocument();
  });

  it("invites section shows invites, expired badge and revoke", async () => {
    const user = userEvent.setup();
    const context = makeMemberContext({
      invitesQuery: {
        data: [{ ...sampleInvite, expired: true }],
        isLoading: false,
        isError: false,
      } as never,
    });
    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(context);
    render(<InvitesSection />);
    expect(screen.getByText("Expired")).toBeInTheDocument();
    expect(screen.getByText("Alice Owner")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Revoke" }));
    expect(context.revokeInviteMutation.mutate).toHaveBeenCalledWith({
      inviteId: "invite-1",
    });

    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(
      makeMemberContext({
        invitesQuery: {
          data: [],
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    cleanup();
    render(<InvitesSection />);
    expect(screen.getByText("No pending invites.")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Revoke" }),
    ).not.toBeInTheDocument();
    expect(ownerMember.userId).toBe("user-1");
  });
});
