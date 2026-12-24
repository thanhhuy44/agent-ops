import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RunTable } from "../components/table";
import * as ContextModule from "../context";
import { makeRunContext, sampleRun } from "./fixtures";

const mockNavigate = vi.fn();
let currentSearch: { page: number; limit: number; q?: string } = {
  page: 1,
  limit: 20,
};

vi.mock("@tanstack/react-router", () => ({
  useSearch: () => currentSearch,
  useNavigate: () => mockNavigate,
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

describe("RunTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentSearch = { page: 1, limit: 20 };
  });

  it("renders loading state", () => {
    vi.spyOn(ContextModule, "useRunContext").mockReturnValue(
      makeRunContext({
        listQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    render(<RunTable />);
    expect(screen.getByText("Loading runs...")).toBeInTheDocument();
  });

  it("renders error state", () => {
    vi.spyOn(ContextModule, "useRunContext").mockReturnValue(
      makeRunContext({
        listQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    render(<RunTable />);
    expect(screen.getByText("Failed to load runs.")).toBeInTheDocument();
  });

  it("renders empty state", () => {
    vi.spyOn(ContextModule, "useRunContext").mockReturnValue(
      makeRunContext({
        listQuery: {
          data: { data: [], pagination: { page: 1, limit: 20, total: 0 } },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    render(<RunTable />);
    expect(screen.getByText(/no runs yet/i)).toBeInTheDocument();
  });

  it("renders runs with badges, usage, link and pagination", async () => {
    const user = userEvent.setup();
    currentSearch = { page: 1, limit: 20 };
    vi.spyOn(ContextModule, "useRunContext").mockReturnValue(
      makeRunContext({
        listQuery: {
          data: {
            data: [sampleRun],
            pagination: { page: 1, limit: 20, total: 25 },
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );

    render(<RunTable />);
    expect(screen.getByText("order-123")).toBeInTheDocument();
    expect(screen.getByText("Running")).toBeInTheDocument();
    expect(screen.getByText("support-agent")).toBeInTheDocument();
    expect(screen.getByText("120 / 45")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /order-123/i });
    expect(link).toHaveAttribute("href", "/w/acme/runs/run-1");

    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({ page: 2 }),
    });
  });
});
