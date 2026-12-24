import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CasesTable } from "../components/cases-table";
import { RunEvaluationButton } from "../components/run-evaluation-button";
import { RunsHistory } from "../components/runs-history";
import { SuiteDetailHeader } from "../components/suite-detail-header";
import { SystemPromptCard } from "../components/system-prompt-card";
import * as DetailContextModule from "../context/detail";
import {
  makeEvalDetailContext,
  sampleCases,
  sampleRun,
  sampleSuite,
} from "./fixtures";

const mockNavigate = vi.fn();
let currentSearch = { page: 1, limit: 10 };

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
        .replace("$suiteId", params?.suiteId ?? "")
        .replace("$evalRunId", params?.evalRunId ?? "")}
      {...props}
    >
      {children}
    </a>
  ),
}));

const baselineRun = sampleRun({ id: "baseline-run", isBaseline: true });
const regressedRun = sampleRun({
  id: "regressed-run",
  passCount: 3,
  failCount: 1,
});
const matchingRun = sampleRun({ id: "matching-run" });

describe("Eval suite detail components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentSearch = { page: 1, limit: 10 };
  });

  it("renders suite header, system prompt and edit action", async () => {
    const user = userEvent.setup();
    const context = makeEvalDetailContext();
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      context,
    );

    render(
      <>
        <SuiteDetailHeader />
        <SystemPromptCard />
      </>,
    );
    expect(
      screen.getByRole("heading", { name: "Support reply quality" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Baseline 4/4")).toBeInTheDocument();
    expect(
      screen.getByText("You are a concise support agent."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /edit suite/i }));
    expect(context.setAction).toHaveBeenCalledWith("edit-suite");

    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({
        suiteQuery: {
          data: {
            ...sampleSuite,
            cases: [],
            baseline: null,
            systemPrompt: "",
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    const { rerender } = render(<SystemPromptCard />);
    expect(screen.getByText("No system prompt set.")).toBeInTheDocument();
    const header = render(<SuiteDetailHeader />);
    expect(header.getAllByText("No baseline set").length).toBeGreaterThan(0);
    rerender(<SystemPromptCard />);
  });

  it("cases table adds, edits, deletes and reorders cases", async () => {
    const user = userEvent.setup();
    const context = makeEvalDetailContext();
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      context,
    );

    render(<CasesTable />);
    expect(screen.getByText("4/20")).toBeInTheDocument();
    expect(screen.getByText("Exact thanks")).toBeInTheDocument();
    expect(screen.getByText("verdict")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /add case/i }));
    expect(context.setAction).toHaveBeenCalledWith("create-case");

    await user.click(screen.getByRole("button", { name: "Edit Exact thanks" }));
    expect(context.setSelectedCase).toHaveBeenCalledWith(sampleCases[0]);
    expect(context.setAction).toHaveBeenCalledWith("update-case");

    await user.click(
      screen.getByRole("button", { name: "Delete Exact thanks" }),
    );
    expect(context.setAction).toHaveBeenCalledWith("delete-case");

    await user.click(
      screen.getByRole("button", { name: "Move Exact thanks down" }),
    );
    expect(context.reorderMutation.mutate).toHaveBeenCalledWith({
      caseIds: ["case-2", "case-1", "case-3", "case-4"],
    });
    expect(
      screen.getByRole("button", { name: "Move Exact thanks up" }),
    ).toBeDisabled();
  });

  it("cases table shows empty state and disables add at 20 cases", async () => {
    const user = userEvent.setup();
    const emptyContext = makeEvalDetailContext({
      suiteQuery: {
        data: { ...sampleSuite, cases: [], baseline: null },
        isLoading: false,
        isError: false,
      } as never,
    });
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      emptyContext,
    );
    const { rerender } = render(<CasesTable />);
    expect(screen.getByText(/no cases yet\. add a case/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /add first case/i }));
    expect(emptyContext.setAction).toHaveBeenCalledWith("create-case");

    const twentyCases = Array.from({ length: 20 }, (_, index) => ({
      ...sampleCases[0],
      id: `case-${index + 1}`,
      name: `Case ${index + 1}`,
      position: index + 1,
    }));
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({
        suiteQuery: {
          data: { ...sampleSuite, cases: twentyCases, baseline: null },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    rerender(<CasesTable />);
    expect(screen.getByRole("button", { name: /add case/i })).toBeDisabled();
  });

  it("run evaluation button respects empty and pending states", async () => {
    const user = userEvent.setup();
    const context = makeEvalDetailContext();
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      context,
    );
    const { rerender } = render(<RunEvaluationButton />);
    const button = screen.getByRole("button", { name: "Run evaluation" });
    await user.click(button);
    expect(context.runMutation.mutate).toHaveBeenCalledTimes(1);

    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({
        suiteQuery: {
          data: { ...sampleSuite, cases: [], baseline: null },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    rerender(<RunEvaluationButton />);
    expect(
      screen.getByRole("button", { name: "Run evaluation" }),
    ).toBeDisabled();

    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({
        runMutation: { mutate: vi.fn(), isPending: true } as never,
      }),
    );
    rerender(<RunEvaluationButton />);
    expect(screen.getByRole("button", { name: "Running..." })).toBeDisabled();
  });

  it("runs history shows regression delta, badges, baseline and pagination", async () => {
    const user = userEvent.setup();
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({
        suiteQuery: {
          data: {
            ...sampleSuite,
            cases: sampleCases,
            baseline: baselineRun,
          },
          isLoading: false,
          isError: false,
        } as never,
        runsQuery: {
          data: {
            data: [regressedRun, baselineRun, matchingRun],
            pagination: { page: 1, limit: 10, total: 15 },
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );

    render(<RunsHistory />);
    expect(screen.getAllByText("Regression").length).toBeGreaterThan(0);
    expect(screen.getByText("-25.0pp")).toBeInTheDocument();
    expect(screen.getAllByText("Baseline").length).toBeGreaterThan(0);
    expect(screen.getByText("Matches baseline")).toBeInTheDocument();
    expect(screen.getByText("0.0pp")).toBeInTheDocument();
    expect(screen.getByText("3/4 (75%)")).toBeInTheDocument();
    const viewLinks = screen.getAllByRole("link", { name: "View" });
    expect(viewLinks[0]).toHaveAttribute(
      "href",
      "/w/acme/eval-runs/regressed-run",
    );

    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({ page: 2 }),
    });
  });

  it("runs history handles loading, error, empty and no-baseline states", () => {
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({
        runsQuery: {
          data: undefined,
          isLoading: true,
          isError: false,
        } as never,
      }),
    );
    const { rerender } = render(<RunsHistory />);
    expect(screen.getByText("Loading eval runs...")).toBeInTheDocument();

    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({
        runsQuery: {
          data: undefined,
          isLoading: false,
          isError: true,
        } as never,
      }),
    );
    rerender(<RunsHistory />);
    expect(screen.getByText("Failed to load eval runs.")).toBeInTheDocument();

    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({
        runsQuery: {
          data: {
            data: [],
            pagination: { page: 1, limit: 10, total: 0 },
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    rerender(<RunsHistory />);
    expect(screen.getByText(/no eval runs yet/i)).toBeInTheDocument();

    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({
        suiteQuery: {
          data: { ...sampleSuite, cases: sampleCases, baseline: null },
          isLoading: false,
          isError: false,
        } as never,
        runsQuery: {
          data: {
            data: [sampleRun()],
            pagination: { page: 1, limit: 10, total: 1 },
          },
          isLoading: false,
          isError: false,
        } as never,
      }),
    );
    rerender(<RunsHistory />);
    expect(screen.getByText("No baseline set")).toBeInTheDocument();
  });

  it("waits for reorder mutation and keeps edit flows reachable", () => {
    const context = makeEvalDetailContext({
      reorderMutation: { mutate: vi.fn(), isPending: true } as never,
    });
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      context,
    );
    render(<CasesTable />);
    expect(
      screen.getByRole("button", { name: "Move Exact thanks down" }),
    ).toBeDisabled();
    expect(context.setAction).not.toHaveBeenCalled();
  });
});
