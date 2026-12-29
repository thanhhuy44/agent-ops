import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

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

import { useEvalDetailContext } from "../context/detail";

const RunStatusBadge = ({
  status,
}: {
  status: "running" | "completed" | "failed";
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

export const RunsHistory = (): React.ReactNode => {
  const { runsQuery, suiteQuery, workspaceSlug } = useEvalDetailContext();
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/evals/$suiteId",
  });
  const navigate = useNavigate({
    from: "/w/$workspaceSlug/evals/$suiteId",
  });

  const { data: response, isLoading, isError } = runsQuery;
  const runs = response?.data ?? [];
  const baseline = suiteQuery.data?.baseline ?? null;
  const pagination = response?.pagination ?? {
    page: searchParams.page,
    limit: searchParams.limit,
    total: 0,
  };
  const totalPages = Math.ceil(pagination.total / pagination.limit) || 1;

  const handlePageChange = (newPage: number): void => {
    void navigate({ search: { ...searchParams, page: newPage } });
  };

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">Runs history</h2>

      {isError ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          Failed to load eval runs.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Started</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Pass rate</TableHead>
                <TableHead>vs baseline</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead className="text-right">Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && runs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="h-24 text-center text-muted-foreground"
                  >
                    Loading eval runs...
                  </TableCell>
                </TableRow>
              ) : runs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="h-24 text-center text-muted-foreground"
                  >
                    No eval runs yet. Run an evaluation to create the first
                    result.
                  </TableCell>
                </TableRow>
              ) : (
                runs.map((run) => {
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
                  const rate = Math.round(
                    passRate(run.passCount, run.total) * 100,
                  );
                  return (
                    <TableRow key={run.id}>
                      <TableCell className="text-sm tabular-nums text-muted-foreground">
                        {formatDateTime(run.startedAt)}
                      </TableCell>
                      <TableCell>
                        <RunStatusBadge status={run.status} />
                      </TableCell>
                      <TableCell className="text-sm font-medium tabular-nums">
                        {run.passCount}/{run.total} ({rate}%)
                      </TableCell>
                      <TableCell className="text-sm tabular-nums">
                        {comparison.deltaPp === null
                          ? "—"
                          : formatDeltaPp(comparison.deltaPp)}
                      </TableCell>
                      <TableCell className="max-w-[14rem] whitespace-normal break-words text-xs text-muted-foreground">
                        {run.provider}
                        {run.model ? ` · ${run.model}` : ""}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {comparison.label === "Regression" ? (
                            <Badge variant="destructive">Regression</Badge>
                          ) : comparison.label === "Improved" ? (
                            <Badge className="bg-emerald-600/10 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-400">
                              Improved
                            </Badge>
                          ) : comparison.label === "Matches baseline" ? (
                            <Badge variant="outline">Matches baseline</Badge>
                          ) : comparison.label === "Baseline" ? (
                            <Badge variant="outline">Baseline</Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              No baseline set
                            </span>
                          )}
                          <Link
                            to="/w/$workspaceSlug/eval-runs/$evalRunId"
                            params={{
                              workspaceSlug,
                              evalRunId: run.id,
                            }}
                            className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                          >
                            View
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="flex flex-col gap-2 px-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div>
          Showing{" "}
          <span className="font-medium text-foreground">
            {pagination.total === 0
              ? 0
              : (pagination.page - 1) * pagination.limit + 1}
          </span>{" "}
          to{" "}
          <span className="font-medium text-foreground">
            {Math.min(pagination.page * pagination.limit, pagination.total)}
          </span>{" "}
          of{" "}
          <span className="font-medium text-foreground">
            {pagination.total}
          </span>{" "}
          runs
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pagination.page <= 1 || isLoading}
            onClick={() => handlePageChange(pagination.page - 1)}
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
            Previous
          </Button>
          <span className="px-2">
            Page {pagination.page} of {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pagination.page >= totalPages || isLoading}
            onClick={() => handlePageChange(pagination.page + 1)}
          >
            Next
            <ChevronRightIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
};
