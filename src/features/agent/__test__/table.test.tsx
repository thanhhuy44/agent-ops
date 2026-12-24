import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AgentTable } from "../components/table";
import * as ContextModule from "../context";
import { makeAgentContext } from "./fixtures";

const mockNavigate = vi.fn();
let currentSearch: { page: number; limit: number; q?: string } = {
  page: 1,
  limit: 20,
};

vi.mock("@tanstack/react-router", () => ({
  useSearch: () => currentSearch,
  useNavigate: () => mockNavigate,
}));

const agent = {
  id: "agent-1",
  workspaceId: "ws-1",
  name: "support-agent",
  description: "Handles support",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  key: {
    keyPrefix: "aok_12345678",
    lastUsedAt: null,
    revokedAt: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  },
};

describe("AgentTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentSearch = { page: 1, limit: 20 };
  });

  it("renders loading state", () => {
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(
      makeAgentContext({
        listQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    render(<AgentTable />);
    expect(screen.getByText("Loading agents...")).toBeInTheDocument();
  });

  it("renders error state", () => {
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(
      makeAgentContext({
        listQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    render(<AgentTable />);
    expect(screen.getByText("Failed to load agents.")).toBeInTheDocument();
  });

  it("renders empty state with create CTA", async () => {
    const user = userEvent.setup();
    const context = makeAgentContext({
      listQuery: {
        data: { data: [], pagination: { page: 1, limit: 20, total: 0 } },
        isLoading: false,
        isError: false,
      } as never,
    });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<AgentTable />);
    expect(screen.getByText("No agents yet.")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /create your first agent/i }),
    );
    expect(context.setAction).toHaveBeenCalledWith("create");
  });

  it("renders agents and action buttons", async () => {
    const user = userEvent.setup();
    const context = makeAgentContext({
      listQuery: {
        data: {
          data: [agent],
          pagination: { page: 1, limit: 20, total: 1 },
        },
        isLoading: false,
        isError: false,
      } as never,
    });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<AgentTable />);
    expect(screen.getByText("support-agent")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("aok_12345678…")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Edit support-agent" }),
    );
    expect(context.setSelectedAgent).toHaveBeenCalledWith(agent);
    expect(context.setAction).toHaveBeenCalledWith("update");

    await user.click(
      screen.getByRole("button", { name: "Rotate key support-agent" }),
    );
    expect(context.setAction).toHaveBeenCalledWith("rotate");

    await user.click(
      screen.getByRole("button", { name: "Revoke key support-agent" }),
    );
    expect(context.setAction).toHaveBeenCalledWith("revoke");

    await user.click(
      screen.getByRole("button", { name: "Delete support-agent" }),
    );
    expect(context.setAction).toHaveBeenCalledWith("delete");
  });

  it("shows revoked state and pagination navigation", async () => {
    const user = userEvent.setup();
    currentSearch = { page: 1, limit: 20 };
    const revoked = {
      ...agent,
      key: { ...agent.key, revokedAt: new Date("2026-01-02T00:00:00Z") },
    };
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(
      makeAgentContext({
        listQuery: {
          data: {
            data: [revoked],
            pagination: { page: 1, limit: 20, total: 25 },
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );

    render(<AgentTable />);
    expect(screen.getByText("Revoked")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Revoke key support-agent" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({ page: 2 }),
    });
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
  });
});
