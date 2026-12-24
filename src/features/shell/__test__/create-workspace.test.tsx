import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as ContextModule from "../context";
import { CreateWorkspaceModal } from "../modals/create-workspace";

const baseContext = (): ContextModule.ShellContextType => ({
  user: { id: "u1", name: "Alice", email: "alice@example.com" },
  workspace: { id: "w1", name: "Acme", slug: "acme", role: "owner" },
  action: "create-workspace",
  setAction: vi.fn(),
  workspacesQuery: { data: [], isLoading: false } as never,
  createWorkspaceMutation: {
    mutate: vi.fn(),
    isPending: false,
  } as never,
  pendingCountQuery: { data: 0, isLoading: false } as never,
  logoutMutation: { mutate: vi.fn(), isPending: false } as never,
});

describe("CreateWorkspaceModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders nothing when closed", () => {
    vi.spyOn(ContextModule, "useShellContext").mockReturnValue({
      ...baseContext(),
      action: null,
    });
    const { container } = render(<CreateWorkspaceModal />);
    expect(container).toBeEmptyDOMElement();
  });

  it("validates the name before submitting", async () => {
    const user = userEvent.setup();
    const ctx = baseContext();
    vi.spyOn(ContextModule, "useShellContext").mockReturnValue(ctx);

    render(<CreateWorkspaceModal />);
    await user.click(screen.getByRole("button", { name: "Create workspace" }));

    expect(
      await screen.findByText("Workspace name is required"),
    ).toBeInTheDocument();
    expect(ctx.createWorkspaceMutation.mutate).not.toHaveBeenCalled();
  });

  it("submits a valid workspace name", async () => {
    const user = userEvent.setup();
    const ctx = baseContext();
    vi.spyOn(ContextModule, "useShellContext").mockReturnValue(ctx);

    render(<CreateWorkspaceModal />);
    await user.type(screen.getByLabelText("Name"), "Production Ops");
    await user.click(screen.getByRole("button", { name: "Create workspace" }));

    await waitFor(() => {
      expect(ctx.createWorkspaceMutation.mutate).toHaveBeenCalledWith({
        name: "Production Ops",
      });
    });
  });

  it("closes on cancel", async () => {
    const user = userEvent.setup();
    const ctx = baseContext();
    vi.spyOn(ContextModule, "useShellContext").mockReturnValue(ctx);

    render(<CreateWorkspaceModal />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(ctx.setAction).toHaveBeenCalledWith(null);
  });
});
