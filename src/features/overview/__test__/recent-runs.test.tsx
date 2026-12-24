import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RecentRuns } from "../components/recent-runs";
import * as ContextModule from "../context";
import { makeOverviewContext } from "./fixtures";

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

describe("RecentRuns", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders loading, error and empty states", () => {
    vi.spyOn(ContextModule, "useOverviewContext").mockReturnValue(
      makeOverviewContext({
        recentRunsQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    const { rerender } = render(<RecentRuns />);
    expect(screen.getByText("Loading recent runs...")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useOverviewContext").mockReturnValue(
      makeOverviewContext({
        recentRunsQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    rerender(<RecentRuns />);
    expect(screen.getByText("Failed to load recent runs.")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useOverviewContext").mockReturnValue(
      makeOverviewContext({
        recentRunsQuery: {
          data: { data: [], pagination: { page: 1, limit: 5, total: 0 } },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    rerender(<RecentRuns />);
    expect(screen.getByText(/no runs yet/i)).toBeInTheDocument();
  });

  it("renders recent runs with links", () => {
    vi.spyOn(ContextModule, "useOverviewContext").mockReturnValue(
      makeOverviewContext({
        recentRunsQuery: {
          data: {
            data: [
              {
                id: "run-1",
                workspaceId: "ws-1",
                agentId: "agent-1",
                agentName: "support-agent",
                externalId: "order-123",
                status: "succeeded",
                input: {},
                output: null,
                error: null,
                metadata: {},
                inputTokens: 10,
                outputTokens: 5,
                costMicroUsd: 100,
                startedAt: new Date("2026-01-01T00:00:00Z"),
                finishedAt: new Date("2026-01-01T00:00:02Z"),
              },
            ],
            pagination: { page: 1, limit: 5, total: 1 },
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    render(<RecentRuns />);
    expect(screen.getByText("order-123")).toBeInTheDocument();
    expect(screen.getByText("Succeeded")).toBeInTheDocument();
    expect(screen.getByText("support-agent")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /view all runs/i }),
    ).toHaveAttribute("href", "/w/acme/runs");
  });
});
