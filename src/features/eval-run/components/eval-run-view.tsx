import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { compareEvalRuns, formatDeltaPp, passRate } from "@/lib/eval/compare";
import { formatDateTime } from "@/lib/format";

import {
  type EvalResultRow,
  type EvalRunRow,
  useEvalRunContext,
} from "../context";

const StatusBadge = ({
  status,
}: {
  status: EvalRunRow["status"];
}): React.ReactNode => {
  if (status === "completed") {
    return (
      <Badge className="bg-emerald-600/10 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-400">
        Completed
      </Badge>
    );
  }
  if (status === "failed") {
    return <Badge variant="destructive">Failed</Badge>;
  }
  return (
    <Badge className="bg-blue-600/10 text-blue-800 dark:bg-blue-400/10 dark:text-blue-300">
      Running
    </Badge>
  );
};

const ResultStatusBadge = ({
  status,
}: {
  status: EvalResultRow["status"];
}): React.ReactNode => {
  return status === "pass" ? (
    <Badge className="bg-emerald-600/10 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-400">
      Pass
    </Badge>
  ) : (
    <Badge variant="destructive">Fail</Badge>
  );
};

export const EvalRunView = (): React.ReactNode => {
  const { runQuery, baselineMutation, workspaceSlug } = useEvalRunContext();
  const data = runQuery.data;

  if (runQuery.isLoading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
        <div className="h-24 animate-pulse rounded-xl border bg-muted/50" />
        <div className="h-56 animate-pulse rounded-xl border bg-muted/50" />
      </div>
    );
  }

  if (runQuery.isError && !data) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive">
        <p className="font-medium">Failed to load eval run.</p>
        <p className="mt-1 text-sm opacity-80">
          {runQuery.error?.message ?? "Please try refreshing the page."}
        </p>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { run, results, baseline } = data;
  const comparison = compareEvalRuns(
    {
      passCount: run.passCount,
      total: run.total,
      isBaseline: run.isBaseline,
      status: run.status,
    },
    baseline
      ? {
          passCount: baseline.passCount,
          total: baseline.total,
          isBaseline: baseline.isBaseline,
          status: baseline.status,
        }
      : null,
  );
  const rate = Math.round(passRate(run.passCount, run.total) * 100);
  const baselineDisabled =
    run.isBaseline || run.status !== "completed" || baselineMutation.isPending;

  return (
    <div className="space-y-5">
      <Link
        to="/w/$workspaceSlug/evals/$suiteId"
        params={{ workspaceSlug, suiteId: run.suiteId }}
        className="inline-flex w-fit items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Back to {run.suiteName}
      </Link>

      <div className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight break-words">
              Eval run · {run.suiteName}
            </h1>
            <StatusBadge status={run.status} />
            {run.isBaseline ? <Badge variant="outline">Baseline</Badge> : null}
          </div>
          <p className="text-sm break-words text-muted-foreground">
            {run.provider}
            {run.model ? ` · ${run.model}` : ""} · started{" "}
            {formatDateTime(run.startedAt)}
            {run.finishedAt
              ? ` · finished ${formatDateTime(run.finishedAt)}`
              : ""}
          </p>
          <p className="font-mono text-xs break-all text-muted-foreground">
            {run.id}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <p className="text-2xl font-semibold tabular-nums">
              {run.passCount}/{run.total}
            </p>
            <p className="text-xs text-muted-foreground">{rate}% passed</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={run.isBaseline ? "outline" : "default"}
            disabled={baselineDisabled}
            onClick={() => baselineMutation.mutate()}
          >
            {baselineMutation.isPending
              ? "Saving..."
              : run.isBaseline
                ? "Baseline"
                : "Set as baseline"}
          </Button>
        </div>
      </div>

      {comparison.regression ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-destructive"
        >
          <AlertTriangleIcon className="mt-0.5 size-5" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Regression detected: {formatDeltaPp(comparison.deltaPp)} vs
              baseline
            </p>
            <p className="text-sm opacity-90">
              Current pass rate {rate}% is below the baseline{" "}
              {Math.round((comparison.baselineRate ?? 0) * 100)}% (
              {baseline?.passCount ?? 0}/{baseline?.total ?? 0}).
            </p>
          </div>
        </div>
      ) : comparison.improved ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-600/20 bg-emerald-600/10 p-4 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400">
          <CheckCircle2Icon className="size-5" aria-hidden="true" />
          <p className="font-semibold">
            Improved by {formatDeltaPp(comparison.deltaPp)} vs baseline
          </p>
        </div>
      ) : comparison.matches ? (
        <div className="rounded-xl border bg-muted/40 p-4 text-sm">
          <span className="font-medium">Matches baseline</span>{" "}
          <span className="text-muted-foreground">
            ({formatDeltaPp(comparison.deltaPp)})
          </span>
        </div>
      ) : comparison.label === "No baseline set" ? (
        <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          No baseline set for this suite. Set this completed run as the baseline
          to compare future runs.
        </div>
      ) : null}

      {run.error ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-medium">Run error</p>
          <p className="mt-1 whitespace-pre-wrap">{run.error}</p>
        </div>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">Results</h2>
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Case</TableHead>
                <TableHead>Input</TableHead>
                <TableHead>Expected</TableHead>
                <TableHead>Actual output</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Latency</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="h-24 text-center text-muted-foreground"
                  >
                    No results recorded for this run.
                  </TableCell>
                </TableRow>
              ) : (
                results.map((result) => (
                  <TableRow key={result.id}>
                    <TableCell>
                      <p className="font-medium break-words">
                        {result.caseName}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {result.grader}
                      </p>
                    </TableCell>
                    <TableCell>
                      <pre className="max-h-40 max-w-xs overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted p-2 font-mono text-xs">
                        {result.input}
                      </pre>
                    </TableCell>
                    <TableCell>
                      <pre className="max-h-40 max-w-xs overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted p-2 font-mono text-xs">
                        {result.expected}
                      </pre>
                    </TableCell>
                    <TableCell>
                      {result.actualOutput === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <pre className="max-h-40 max-w-xs overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted p-2 font-mono text-xs">
                          {result.actualOutput}
                        </pre>
                      )}
                    </TableCell>
                    <TableCell>
                      <ResultStatusBadge status={result.status} />
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal break-words text-xs text-muted-foreground">
                      {result.reason ?? "—"}
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums text-muted-foreground">
                      {result.latencyMs} ms
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
};
