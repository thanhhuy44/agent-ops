import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceNav } from "../components/nav";
import { Shell } from "../components/shell";
import { WorkspaceSwitcher } from "../components/switcher";
import * as ContextModule from "../context";

const mockNavigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
    ...props
  }: React.ComponentProps<"a"> & {
    to: string;
    params?: { workspaceSlug?: string };
  }) => (
    <a
      href={to.replace("$workspaceSlug", params?.workspaceSlug ?? "")}
      {...props}
    >
      {children}
    </a>
  ),
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: "/w/acme/runs/run-1" }),
}));

const baseContext: ContextModule.ShellContextType = {
  user: { id: "u1", name: "Alice", email: "alice@example.com" },
  workspace: {
    id: "w1",
    name: "Acme",
    slug: "acme",
    role: "owner",
  },
  action: null,
  setAction: vi.fn(),
  workspacesQuery: {
    data: [
      {
        id: "w1",
        name: "Acme",
        slug: "acme",
        role: "owner",
        createdAt: new Date(),
      },
    ],
    isLoading: false,
    isError: false,
  } as never,
  createWorkspaceMutation: {
    mutate: vi.fn(),
    isPending: false,
  } as never,
  pendingCountQuery: { data: 0, isLoading: false } as never,
  logoutMutation: {
    mutate: vi.fn(),
    isPending: false,
  } as never,
};

describe("Shell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the workspace shell, nav and user controls", () => {
    vi.spyOn(ContextModule, "useShellContext").mockReturnValue(baseContext);

    render(
      <Shell>
        <p>Page content</p>
      </Shell>,
    );

    expect(screen.getAllByText("Agent Ops").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Acme").length).toBeGreaterThan(0);
    expect(screen.getByText("Page content")).toBeInTheDocument();
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /runs/i }).length,
    ).toBeGreaterThan(0);
  });

  it("triggers logout when the sign out button is clicked", async () => {
    const user = userEvent.setup();
    const logoutMutate = vi.fn();
    vi.spyOn(ContextModule, "useShellContext").mockReturnValue({
      ...baseContext,
      logoutMutation: {
        mutate: logoutMutate,
        isPending: false,
      } as never,
    });

    render(<Shell />);
    await user.click(screen.getAllByRole("button", { name: /sign out/i })[0]);
    expect(logoutMutate).toHaveBeenCalledTimes(1);
  });

  it("marks the active nav item with aria-current", () => {
    vi.spyOn(ContextModule, "useShellContext").mockReturnValue(baseContext);

    render(<WorkspaceNav />);

    const active = screen.getByRole("link", { name: "Runs" });
    expect(active).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("shows the pending approvals badge when count is non-zero", () => {
    vi.spyOn(ContextModule, "useShellContext").mockReturnValue({
      ...baseContext,
      pendingCountQuery: { data: 3, isLoading: false } as never,
    });
    render(<WorkspaceNav />);
    expect(screen.getByLabelText("3 pending approvals")).toHaveTextContent("3");
  });

  it("opens the create workspace modal from the switcher", async () => {
    const user = userEvent.setup();
    const setAction = vi.fn();
    vi.spyOn(ContextModule, "useShellContext").mockReturnValue({
      ...baseContext,
      setAction,
    });

    render(<WorkspaceSwitcher />);
    await user.click(screen.getByRole("button", { name: "Create workspace" }));
    expect(setAction).toHaveBeenCalledWith("create-workspace");
  });
});
