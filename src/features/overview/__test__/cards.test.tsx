import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OverviewCards } from "../components/cards";
import * as ContextModule from "../context";
import { makeOverviewContext } from "./fixtures";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
    search,
    ...props
  }: React.ComponentProps<"a"> & {
    to: string;
    params?: Record<string, string>;
    search?: { status?: string };
  }) => (
    <a
      href={`${to.replace("$workspaceSlug", params?.workspaceSlug ?? "")}${
        search?.status ? `?status=${search.status}` : ""
      }`}
      {...props}
    >
      {children}
    </a>
  ),
}));

describe("OverviewCards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders loading placeholders", () => {
    vi.spyOn(ContextModule, "useOverviewContext").mockReturnValue(
      makeOverviewContext({
        statsQuery: {
          isLoading: true,
          isError: false,
          data: undefined,
        } as never,
        pendingCountQuery: {
          isLoading: true,
          isError: false,
          data: undefined,
        } as never,
        latestEvalLoading: true,
      }),
    );
    render(<OverviewCards />);
    expect(screen.getAllByText("…")).toHaveLength(4);
  });

  it("renders loaded counts, eval rate and links", () => {
    vi.spyOn(ContextModule, "useOverviewContext").mockReturnValue(
      makeOverviewContext({
        statsQuery: {
          isLoading: false,
          isError: false,
          data: { runningCount: 2, failed24hCount: 1 },
        } as never,
        pendingCountQuery: {
          isLoading: false,
          isError: false,
          data: 3,
        } as never,
        latestEvalPassRate: 95,
      }),
    );
    render(<OverviewCards />);

    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("95.0%")).toBeInTheDocument();

    const running = screen.getByRole("link", { name: /running runs/i });
    expect(running).toHaveAttribute("href", "/w/acme/runs?status=running");
    const approvals = screen.getByRole("link", {
      name: /pending approvals/i,
    });
    expect(approvals).toHaveAttribute("href", "/w/acme/approvals");
    const failed = screen.getByRole("link", { name: /failed runs/i });
    expect(failed).toHaveAttribute("href", "/w/acme/runs?status=failed");
  });

  it("shows empty eval placeholder and handles errors", () => {
    vi.spyOn(ContextModule, "useOverviewContext").mockReturnValue(
      makeOverviewContext({
        statsQuery: { isLoading: false, isError: true } as never,
        pendingCountQuery: { isLoading: false, isError: true } as never,
        latestEvalPassRate: null,
      }),
    );
    render(<OverviewCards />);
    expect(screen.getByText("No eval runs yet")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(4);
  });
});
