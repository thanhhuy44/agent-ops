import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsHeader } from "../components/header";
import { WorkspaceSettingsForm } from "../components/workspace-settings-form";
import * as ContextModule from "../context";
import type { SettingsContextType, WorkspaceDetail } from "../context";

const workspace: WorkspaceDetail = {
  id: "ws-123",
  name: "Acme Workspace",
  slug: "acme",
  role: "owner",
  createdAt: new Date("2026-01-01T00:00:00Z"),
};

const makeContext = (
  overrides: Partial<SettingsContextType> = {},
): SettingsContextType => ({
  workspaceSlug: "acme",
  workspaceQuery: {
    data: workspace,
    isLoading: false,
    isError: false,
  } as never,
  renameMutation: { mutate: vi.fn(), isPending: false } as never,
  ...overrides,
});

describe("Workspace settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders header and form values", async () => {
    vi.spyOn(ContextModule, "useSettingsContext").mockReturnValue(
      makeContext(),
    );
    render(
      <>
        <SettingsHeader />
        <WorkspaceSettingsForm />
      </>,
    );
    expect(
      screen.getByRole("heading", { name: "Settings" }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByLabelText("Workspace name")).toHaveValue(
        "Acme Workspace",
      );
    });
    expect(screen.getByText("ws-123")).toBeInTheDocument();
    expect(screen.getByText("acme")).toBeInTheDocument();
  });

  it("renames workspace for owner and validates empty name", async () => {
    const user = userEvent.setup();
    const context = makeContext();
    vi.spyOn(ContextModule, "useSettingsContext").mockReturnValue(context);
    render(<WorkspaceSettingsForm />);

    const input = screen.getByLabelText("Workspace name");
    await user.clear(input);
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(context.renameMutation.mutate).not.toHaveBeenCalled();

    await user.type(input, "  New Name  ");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(context.renameMutation.mutate).toHaveBeenCalledWith({
        name: "New Name",
      });
    });
  });

  it("disables rename for members and shows loading/error states", () => {
    vi.spyOn(ContextModule, "useSettingsContext").mockReturnValue(
      makeContext({
        workspaceQuery: {
          data: { ...workspace, role: "member" },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    const { rerender } = render(<WorkspaceSettingsForm />);
    expect(screen.getByLabelText("Workspace name")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(
      screen.getByText(/only workspace owners and admins can rename/i),
    ).toBeInTheDocument();

    vi.spyOn(ContextModule, "useSettingsContext").mockReturnValue(
      makeContext({
        workspaceQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    rerender(<WorkspaceSettingsForm />);
    expect(document.querySelector(".animate-pulse")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useSettingsContext").mockReturnValue(
      makeContext({
        workspaceQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    rerender(<WorkspaceSettingsForm />);
    expect(
      screen.getByText("Failed to load workspace settings."),
    ).toBeInTheDocument();
  });
});
