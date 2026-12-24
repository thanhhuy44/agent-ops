import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RunDetailView } from "../components/detail-view";
import * as DetailContextModule from "../context/detail";
import { makeRunDetailContext, sampleRunDetail } from "./fixtures";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
    ...props
  }: React.ComponentProps<"a"> & {
    to: string;
    params?: Record<string, string>;
  }) => (
    <a
      href={to
        .replace("$workspaceSlug", params?.workspaceSlug ?? "")
        .replace("$runId", params?.runId ?? "")}
      {...props}
    >
      {children}
    </a>
  ),
}));

describe("RunDetailView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders loading skeleton", () => {
    vi.spyOn(DetailContextModule, "useRunDetailContext").mockReturnValue(
      makeRunDetailContext({
        runQuery: { data: undefined, isLoading: true, isError: false } as never,
      }),
    );
    render(<RunDetailView />);
    expect(document.querySelector(".animate-pulse")).toBeInTheDocument();
  });

  it("renders error state", () => {
    vi.spyOn(DetailContextModule, "useRunDetailContext").mockReturnValue(
      makeRunDetailContext({
        runQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
          error: { message: "Run not found" },
        } as never,
      }),
    );
    render(<RunDetailView />);
    expect(screen.getByText("Failed to load run.")).toBeInTheDocument();
    expect(screen.getByText("Run not found")).toBeInTheDocument();
  });

  it("renders run header, usage, timeline JSON and pending approvals", () => {
    vi.spyOn(DetailContextModule, "useRunDetailContext").mockReturnValue(
      makeRunDetailContext({
        runQuery: {
          data: sampleRunDetail,
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    render(<RunDetailView />);

    expect(
      screen.getByRole("heading", { name: "order-123" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Succeeded")).toBeInTheDocument();
    expect(screen.getByText("Input tokens")).toBeInTheDocument();
    expect(screen.getByText("120")).toBeInTheDocument();
    expect(screen.getByText("$0.001234")).toBeInTheDocument();

    expect(screen.getAllByText("search_kb")).toHaveLength(2);
    expect(screen.getByText("Tool call")).toBeInTheDocument();
    expect(screen.getByText("Tool result")).toBeInTheDocument();
    expect(screen.getByText(/"query": "refund"/)).toBeInTheDocument();
    expect(screen.getByText(/"limit": 3/)).toBeInTheDocument();

    expect(screen.getByText("send_email")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /open approval queue/i }),
    ).toHaveAttribute("href", "/w/acme/approvals");
    expect(screen.getByRole("link", { name: /back to runs/i })).toHaveAttribute(
      "href",
      "/w/acme/runs",
    );
  });

  it("renders empty timeline and no pending approvals", () => {
    vi.spyOn(DetailContextModule, "useRunDetailContext").mockReturnValue(
      makeRunDetailContext({
        runQuery: {
          data: {
            ...sampleRunDetail,
            events: [],
            pendingApprovals: [],
            error: "Something failed",
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    render(<RunDetailView />);
    expect(screen.getByText("No events recorded yet.")).toBeInTheDocument();
    expect(
      screen.getByText("No pending approvals for this run."),
    ).toBeInTheDocument();
    expect(screen.getByText("Run error")).toBeInTheDocument();
    expect(screen.getByText("Something failed")).toBeInTheDocument();
  });
});
