import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EvalHeader } from "../components/header";
import { EvalTable } from "../components/table";
import * as ContextModule from "../context";
import { DeleteSuiteModal } from "../modals/delete-suite";
import { UpsertSuiteModal } from "../modals/upsert-suite";
import { makeEvalContext, sampleSuite } from "./fixtures";

const mockNavigate = vi.fn();
let currentSearch = { page: 1, limit: 20 };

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
        .replace("$suiteId", params?.suiteId ?? "")}
      {...props}
    >
      {children}
    </a>
  ),
}));

describe("Eval list components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentSearch = { page: 1, limit: 20 };
  });

  it("header opens create modal", async () => {
    const user = userEvent.setup();
    const context = makeEvalContext();
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(context);
    render(<EvalHeader />);
    await user.click(screen.getByRole("button", { name: /create suite/i }));
    expect(context.setSelectedSuite).toHaveBeenCalledWith(null);
    expect(context.setAction).toHaveBeenCalledWith("create");
  });

  it("table renders loading, error, empty and loaded states", async () => {
    const user = userEvent.setup();
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(
      makeEvalContext({
        listQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    const { rerender } = render(<EvalTable />);
    expect(screen.getByText("Loading eval suites...")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(
      makeEvalContext({
        listQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    rerender(<EvalTable />);
    expect(screen.getByText("Failed to load eval suites.")).toBeInTheDocument();

    const emptyContext = makeEvalContext({
      listQuery: {
        data: { data: [], pagination: { page: 1, limit: 20, total: 0 } },
        isLoading: false,
        isError: false,
      } as never,
    });
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(emptyContext);
    rerender(<EvalTable />);
    expect(screen.getByText("No eval suites yet.")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /create your first suite/i }),
    );
    expect(emptyContext.setAction).toHaveBeenCalledWith("create");

    const loadedContext = makeEvalContext({
      listQuery: {
        data: {
          data: [sampleSuite],
          pagination: { page: 1, limit: 20, total: 25 },
        },
        isLoading: false,
        isError: false,
      } as never,
    });
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(loadedContext);
    rerender(<EvalTable />);
    expect(screen.getByText("Support reply quality")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Support reply quality" }),
    ).toHaveAttribute("href", "/w/acme/evals/suite-1");
    expect(screen.getByText("4")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Edit Support reply quality" }),
    );
    expect(loadedContext.setAction).toHaveBeenCalledWith("update");
    await user.click(
      screen.getByRole("button", { name: "Delete Support reply quality" }),
    );
    expect(loadedContext.setAction).toHaveBeenCalledWith("delete");
    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({ page: 2 }),
    });
  });

  it("upsert suite modal validates, creates, edits and cancels", async () => {
    const user = userEvent.setup();
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(
      makeEvalContext({ action: "create" }),
    );
    const { rerender } = render(<UpsertSuiteModal />);
    await user.click(screen.getByRole("button", { name: "Create suite" }));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();

    const createContext = makeEvalContext({ action: "create" });
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(createContext);
    rerender(<UpsertSuiteModal />);
    await user.type(screen.getByLabelText("Name"), "Quality suite");
    await user.type(screen.getByLabelText("System prompt"), "Be concise.");
    await user.click(screen.getByRole("button", { name: "Create suite" }));
    await waitFor(() => {
      expect(createContext.createMutation.mutate).toHaveBeenCalledWith({
        name: "Quality suite",
        description: undefined,
        systemPrompt: "Be concise.",
      });
    });

    const editContext = makeEvalContext({
      action: "update",
      selectedSuite: sampleSuite,
    });
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(editContext);
    rerender(<UpsertSuiteModal />);
    await waitFor(() => {
      expect(screen.getByLabelText("Name")).toHaveValue(
        "Support reply quality",
      );
    });
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Support v2");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(editContext.updateMutation.mutate).toHaveBeenCalledWith({
        id: "suite-1",
        name: "Support v2",
        description: "Evaluates support replies",
        systemPrompt: "You are a concise support agent.",
      });
    });

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(editContext.setAction).toHaveBeenCalledWith(null);
  });

  it("delete suite modal confirms and handles pending", async () => {
    const user = userEvent.setup();
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(
      makeEvalContext({ action: null }),
    );
    const { container, rerender } = render(<DeleteSuiteModal />);
    expect(container).toBeEmptyDOMElement();

    const context = makeEvalContext({
      action: "delete",
      selectedSuite: sampleSuite,
    });
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(context);
    rerender(<DeleteSuiteModal />);
    await user.click(screen.getByRole("button", { name: "Delete suite" }));
    expect(context.deleteMutation.mutate).toHaveBeenCalledWith({
      id: "suite-1",
    });

    const pendingContext = makeEvalContext({
      action: "delete",
      selectedSuite: sampleSuite,
      deleteMutation: { mutate: vi.fn(), isPending: true } as never,
    });
    vi.spyOn(ContextModule, "useEvalContext").mockReturnValue(pendingContext);
    rerender(<DeleteSuiteModal />);
    expect(screen.getByRole("button", { name: "Deleting..." })).toBeDisabled();
  });
});
