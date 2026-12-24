import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as ContextModule from "../context";
import { CreateInviteModal } from "../modals/create-invite";
import { InviteLinkModal } from "../modals/invite-link";
import { RemoveMemberModal } from "../modals/remove-member";
import { makeMemberContext, ownerMember } from "./fixtures";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("Member modals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("create invite modal submits the selected role", async () => {
    const user = userEvent.setup();
    const context = makeMemberContext({ action: "create-invite" });
    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(context);
    render(<CreateInviteModal />);

    await user.click(
      screen.getByRole("button", { name: "Create invite link" }),
    );
    await waitFor(() => {
      expect(context.createInviteMutation.mutate).toHaveBeenCalledWith({
        role: "member",
      });
    });

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(context.setAction).toHaveBeenCalledWith(null);
  });

  it("invite link modal shows the URL once, copies and closes", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const context = makeMemberContext({
      action: "show-invite",
      revealedInvite: {
        url: "http://localhost:3000/join/secret-token",
        role: "member",
        expiresAt: new Date("2027-01-01T00:00:00Z"),
      },
    });
    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(context);
    render(<InviteLinkModal />);

    expect(screen.getByTestId("invite-url")).toHaveTextContent(
      "http://localhost:3000/join/secret-token",
    );
    await user.click(screen.getByRole("button", { name: /copy/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        "http://localhost:3000/join/secret-token",
      );
    });
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(context.setRevealedInvite).toHaveBeenCalledWith(null);
    expect(context.setAction).toHaveBeenCalledWith(null);
  });

  it("remove member modal confirms removal", async () => {
    const user = userEvent.setup();
    const context = makeMemberContext({
      action: "remove",
      selectedMember: ownerMember,
    });
    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(context);
    const { rerender } = render(<RemoveMemberModal />);
    await user.click(screen.getByRole("button", { name: "Remove member" }));
    expect(context.removeMemberMutation.mutate).toHaveBeenCalledWith({
      userId: "user-1",
    });

    const pending = makeMemberContext({
      action: "remove",
      selectedMember: ownerMember,
      removeMemberMutation: { mutate: vi.fn(), isPending: true } as never,
    });
    vi.spyOn(ContextModule, "useMemberContext").mockReturnValue(pending);
    rerender(<RemoveMemberModal />);
    expect(screen.getByRole("button", { name: "Removing..." })).toBeDisabled();
  });
});
