import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApprovalTable } from "../components/table";
import * as ContextModule from "../context";
import {
  makeApprovalContext,
  sampleHistoryApproval,
  samplePendingApproval,
} from "./fixtures";

const mockNavigate = vi.fn();
let currentSearch = { tab: "pending", page: 1, limit: 20 };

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

describe("ApprovalTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentSearch = { tab: "pending", page: 1, limit: 20 };
  });

  it("renders loading and error states", () => {
    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(
      makeApprovalContext({
        listQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    const { rerender } = render(<ApprovalTable />);
    expect(screen.getByText("Loading approvals...")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(
      makeApprovalContext({
        listQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    rerender(<ApprovalTable />);
    expect(screen.getByText("Failed to load approvals.")).toBeInTheDocument();
  });

  it("renders empty pending state", () => {
    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(
      makeApprovalContext({
        listQuery: {
          data: { data: [], pagination: { page: 1, limit: 20, total: 0 } },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    render(<ApprovalTable />);
    expect(
      screen.getByText(/no pending approvals\. you're all caught up/i),
    ).toBeInTheDocument();
  });

  it("renders pending rows with arguments and approve/reject actions", async () => {
    const user = userEvent.setup();
    const context = makeApprovalContext({
      listQuery: {
        data: {
          data: [samplePendingApproval],
          pagination: { page: 1, limit: 20, total: 1 },
        },
        isLoading: false,
        isError: false,
      } as never,
    });
    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(context);

    render(<ApprovalTable />);
    expect(screen.getByText("send_email")).toBeInTheDocument();
    expect(screen.getByText("Send refund confirmation")).toBeInTheDocument();
    expect(screen.getByText(/"customer@example.com"/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "order-123" })).toHaveAttribute(
      "href",
      "/w/acme/runs/run-1",
    );

    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(context.setSelectedApproval).toHaveBeenCalledWith(
      samplePendingApproval,
    );
    expect(context.setAction).toHaveBeenCalledWith("approve");

    await user.click(screen.getByRole("button", { name: "Reject" }));
    expect(context.setAction).toHaveBeenCalledWith("reject");
  });

  it("renders history rows with status, decider and reason and paginates", async () => {
    const user = userEvent.setup();
    currentSearch = { tab: "history", page: 1, limit: 20 };
    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(
      makeApprovalContext({
        tab: "history",
        listQuery: {
          data: {
            data: [sampleHistoryApproval],
            pagination: { page: 1, limit: 20, total: 25 },
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );

    render(<ApprovalTable />);
    expect(screen.getByText("delete_file")).toBeInTheDocument();
    expect(screen.getByText("Rejected")).toBeInTheDocument();
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText(/not allowed by policy/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({ page: 2 }),
    });
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
  });
});
