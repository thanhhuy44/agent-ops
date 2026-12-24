import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuditFilter } from "../components/filter";
import { AuditHeader } from "../components/header";
import { AuditTable } from "../components/table";
import * as ContextModule from "../context";
import type { AuditEntry } from "../context";

const mockNavigate = vi.fn();
let currentSearch: {
  page: number;
  limit: number;
  action?: string;
} = { page: 1, limit: 20 };

vi.mock("@tanstack/react-router", () => ({
  useSearch: () => currentSearch,
  useNavigate: () => mockNavigate,
}));

const entry = (overrides: Partial<AuditEntry> = {}): AuditEntry => ({
  id: "audit-1",
  workspaceId: "ws-1",
  actorUserId: "user-1",
  actorAgentId: null,
  action: "approval.approved",
  targetType: "approval",
  targetId: "approval-1",
  metadata: { toolName: "send_email" },
  createdAt: new Date("2026-01-01T00:00:00Z"),
  actorName: "Alice Owner",
  actorEmail: "alice@example.com",
  ...overrides,
});

const makeContext = (
  overrides: Partial<ContextModule.AuditContextType> = {},
): ContextModule.AuditContextType => ({
  workspaceSlug: "acme",
  listQuery: {
    data: {
      data: [entry()],
      pagination: { page: 1, limit: 20, total: 1 },
    },
    isLoading: false,
    isError: false,
  } as never,
  ...overrides,
});

describe("Audit feature", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentSearch = { page: 1, limit: 20 };
  });

  it("header renders title", () => {
    render(<AuditHeader />);
    expect(
      screen.getByRole("heading", { name: "Audit log" }),
    ).toBeInTheDocument();
  });

  it("filter debounces action into URL and resets", async () => {
    const user = userEvent.setup();
    render(<AuditFilter />);
    await user.type(
      screen.getByLabelText("Filter audit by action"),
      "approval",
    );
    await waitFor(
      () => {
        expect(mockNavigate).toHaveBeenCalledWith({
          search: expect.objectContaining({ action: "approval", page: 1 }),
        });
      },
      { timeout: 1500 },
    );

    currentSearch = { page: 2, limit: 20, action: "approval" };
    render(<AuditFilter />);
    await user.click(screen.getAllByRole("button", { name: /reset/i })[0]);
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({ action: undefined, page: 1 }),
    });
  });

  it("table renders loading, error, empty and loaded states", async () => {
    const user = userEvent.setup();
    vi.spyOn(ContextModule, "useAuditContext").mockReturnValue(
      makeContext({
        listQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    const { rerender } = render(<AuditTable />);
    expect(screen.getByText("Loading audit log...")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useAuditContext").mockReturnValue(
      makeContext({
        listQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    rerender(<AuditTable />);
    expect(screen.getByText("Failed to load audit log.")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useAuditContext").mockReturnValue(
      makeContext({
        listQuery: {
          data: { data: [], pagination: { page: 1, limit: 20, total: 0 } },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    rerender(<AuditTable />);
    expect(screen.getByText("No audit entries yet.")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useAuditContext").mockReturnValue(
      makeContext({
        listQuery: {
          data: {
            data: [
              entry(),
              entry({
                id: "audit-2",
                actorUserId: null,
                actorAgentId: "agent-12345678",
                actorName: null,
                actorEmail: null,
                action: "run.created",
                metadata: {},
              }),
              entry({
                id: "audit-3",
                actorUserId: null,
                actorAgentId: null,
                actorName: null,
                actorEmail: null,
                action: "approval.expired",
                targetType: "approval",
                targetId: null,
                metadata: {},
              }),
            ],
            pagination: { page: 1, limit: 20, total: 25 },
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    rerender(<AuditTable />);
    expect(screen.getByText("approval.approved")).toBeInTheDocument();
    expect(
      screen.getByText("Alice Owner (alice@example.com)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Agent agent-12")).toBeInTheDocument();
    expect(screen.getByText("System")).toBeInTheDocument();
    expect(screen.getByText(/"toolName": "send_email"/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({ page: 2 }),
    });
  });
});
