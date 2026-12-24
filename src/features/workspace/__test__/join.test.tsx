import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as JoinContextModule from "../context/join";
import { JoinPage } from "../join";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...props
  }: React.ComponentProps<"a"> & { to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

const makeJoinContext = (
  overrides: Partial<JoinContextModule.JoinContextType> = {},
): JoinContextModule.JoinContextType => ({
  token: "secret-token",
  previewQuery: {
    data: {
      workspaceName: "Acme Workspace",
      workspaceSlug: "acme",
      role: "member",
      expiresAt: new Date("2027-01-01T00:00:00Z"),
    },
    isLoading: false,
    isError: false,
  } as never,
  acceptMutation: { mutate: vi.fn(), isPending: false } as never,
  ...overrides,
});

describe("JoinPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders loading state", () => {
    vi.spyOn(JoinContextModule, "useJoinContext").mockReturnValue(
      makeJoinContext({
        previewQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    render(<JoinPage />);
    expect(screen.getByText("Checking invite...")).toBeInTheDocument();
  });

  it("renders invalid invite state with link back to workspaces", () => {
    vi.spyOn(JoinContextModule, "useJoinContext").mockReturnValue(
      makeJoinContext({
        previewQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    render(<JoinPage />);
    expect(screen.getByText("Invite unavailable")).toBeInTheDocument();
    expect(
      screen.getByText(/go to your workspaces/i).closest("a"),
    ).toHaveAttribute("href", "/w");
  });

  it("shows workspace name/role and accepts the invite", async () => {
    const user = userEvent.setup();
    const context = makeJoinContext();
    vi.spyOn(JoinContextModule, "useJoinContext").mockReturnValue(context);
    render(<JoinPage />);

    expect(screen.getByText("Join Acme Workspace")).toBeInTheDocument();
    expect(screen.getByText("member")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Accept invite" }));
    expect(context.acceptMutation.mutate).toHaveBeenCalledTimes(1);
  });

  it("disables the accept button while joining", () => {
    vi.spyOn(JoinContextModule, "useJoinContext").mockReturnValue(
      makeJoinContext({
        acceptMutation: { mutate: vi.fn(), isPending: true } as never,
      }),
    );
    render(<JoinPage />);
    expect(screen.getByRole("button", { name: "Joining..." })).toBeDisabled();
  });
});
