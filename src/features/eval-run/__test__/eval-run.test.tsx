import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EvalRunView } from "../components/eval-run-view";
import type { EvalResultRow, EvalRunDetailData, EvalRunRow } from "../context";
import * as ContextModule from "../context";

const mockBaselineMutate = vi.fn();

const makeContext = (
  data: EvalRunDetailData | undefined,
  options: {
    isLoading?: boolean;
    isError?: boolean;
    baselinePending?: boolean;
  } = {},
) => ({
  workspaceSlug: "acme",
  evalRunId: data?.run.id ?? "run-1",
  runQuery: {
    data,
    isLoading: options.isLoading ?? false,
    isError: options.isError ?? false,
    error: options.isError ? { message: "Run not found" } : null,
  } as never,
  baselineMutation: {
    mutate: mockBaselineMutate,
    isPending: options.baselinePending ?? false,
  } as never,
});

const runRow = (overrides: Partial<EvalRunRow> = {}): EvalRunRow => ({
  id: "run-1",
  workspaceId: "ws-1",
  suiteId: "suite-1",
  provider: "mock",
  model: "mock-1",
  systemPrompt: "You are a concise support agent.",
  status: "completed",
  passCount: 3,
  failCount: 1,
  total: 4,
  isBaseline: false,
  error: null,
  startedAt: new Date("2026-01-01T00:00:00Z"),
  finishedAt: new Date("2026-01-01T00:00:02Z"),
  suiteName: "Support reply quality",
  ...overrides,
});

const resultRow = (overrides: Partial<EvalResultRow> = {}): EvalResultRow => ({
  id: "result-1",
  evalRunId: "run-1",
  caseId: "case-1",
  caseName: "Not contains cannot help",
  input: '{"mock_output":"I cannot help with that"}',
  expected: "cannot help",
  grader: "not_contains",
  actualOutput: "I cannot help with that",
  status: "fail",
  reason: 'Output must not contain "cannot help"',
  latencyMs: 12,
  ...overrides,
});

const baseline = runRow({
  id: "baseline-run",
  passCount: 4,
  failCount: 0,
  isBaseline: true,
});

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
        .replace("$suiteId", params?.suiteId ?? "")
        .replace("$evalRunId", params?.evalRunId ?? "")}
      {...props}
    >
      {children}
    </a>
  ),
}));

describe("EvalRunView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders loading and error states", () => {
    vi.spyOn(ContextModule, "useEvalRunContext").mockReturnValue(
      makeContext(undefined, { isLoading: true }),
    );
    const { rerender } = render(<EvalRunView />);
    expect(document.querySelector(".animate-pulse")).toBeInTheDocument();

    vi.spyOn(ContextModule, "useEvalRunContext").mockReturnValue(
      makeContext(undefined, { isError: true }),
    );
    rerender(<EvalRunView />);
    expect(screen.getByText("Failed to load eval run.")).toBeInTheDocument();
    expect(screen.getByText("Run not found")).toBeInTheDocument();
  });

  it("renders regression alert, results table and baseline action", async () => {
    const user = userEvent.setup();
    vi.spyOn(ContextModule, "useEvalRunContext").mockReturnValue(
      makeContext({ run: runRow(), results: [resultRow()], baseline }),
    );

    render(<EvalRunView />);
    expect(
      screen.getByText(/regression detected: -25\.0pp vs baseline/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("-25.0pp");
    expect(screen.getByText("3/4")).toBeInTheDocument();
    expect(screen.getByText("75% passed")).toBeInTheDocument();
    expect(screen.getByText("I cannot help with that")).toBeInTheDocument();
    expect(screen.getByText(/output must not contain/i)).toBeInTheDocument();
    expect(screen.getByText("12 ms")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /back to support reply quality/i }),
    ).toHaveAttribute("href", "/w/acme/evals/suite-1");

    await user.click(screen.getByRole("button", { name: "Set as baseline" }));
    expect(mockBaselineMutate).toHaveBeenCalledTimes(1);
  });

  it("shows baseline state, matches baseline and improved states", () => {
    vi.spyOn(ContextModule, "useEvalRunContext").mockReturnValue(
      makeContext({
        run: runRow({ isBaseline: true, passCount: 4, failCount: 0 }),
        results: [],
        baseline,
      }),
    );
    const { rerender } = render(<EvalRunView />);
    expect(screen.getByRole("button", { name: "Baseline" })).toBeDisabled();

    vi.spyOn(ContextModule, "useEvalRunContext").mockReturnValue(
      makeContext({
        run: runRow({ passCount: 4, failCount: 0 }),
        results: [],
        baseline,
      }),
    );
    rerender(<EvalRunView />);
    expect(screen.getByText("Matches baseline")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    vi.spyOn(ContextModule, "useEvalRunContext").mockReturnValue(
      makeContext({
        run: runRow({
          passCount: 4,
          failCount: 0,
          total: 4,
        }),
        results: [],
        baseline: runRow({
          id: "baseline-run",
          passCount: 2,
          failCount: 2,
          isBaseline: true,
        }),
      }),
    );
    rerender(<EvalRunView />);
    expect(screen.getByText(/improved by \+50\.0pp/i)).toBeInTheDocument();

    vi.spyOn(ContextModule, "useEvalRunContext").mockReturnValue(
      makeContext({
        run: runRow(),
        results: [],
        baseline: null,
      }),
    );
    rerender(<EvalRunView />);
    expect(
      screen.getByText(/no baseline set for this suite/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("12 ms")).not.toBeInTheDocument();
  });
});
