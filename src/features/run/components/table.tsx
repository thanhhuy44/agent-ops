import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatCost,
  formatDateTime,
  formatDuration,
  formatTokens,
} from "@/lib/format";

import { type RunItem, useRunContext } from "../context";
import { RunStatusBadge } from "./status-badge";

export const RunTable = (): React.ReactNode => {
  const { listQuery, workspaceSlug } = useRunContext();
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/runs/",
  });
  const navigate = useNavigate({ from: "/w/$workspaceSlug/runs/" });

  const { data: response, isLoading, isError } = listQuery;
  const items = response?.data ?? [];
  const pagination = response?.pagination ?? {
    page: searchParams.page,
    limit: searchParams.limit,
    total: 0,
  };
  const totalPages = Math.ceil(pagination.total / pagination.limit) || 1;

  const handlePageChange = (newPage: number): void => {
    void navigate({ search: { ...searchParams, page: newPage } });
  };

  if (isError) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive">
        <p className="font-medium">Failed to load runs.</p>
        <p className="mt-1 text-sm opacity-80">
          Please try refreshing the page.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Run</TableHead>
              <TableHead>Agent</TableHead>
              <TableHead>Started</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead className="text-right">Tokens</TableHead>
              <TableHead className="text-right">Cost</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-32 text-center text-muted-foreground"
                >
                  Loading runs...
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-32 text-center text-muted-foreground"
                >
                  {searchParams.q || searchParams.status || searchParams.agentId
                    ? "No runs match your filters."
                    : "No runs yet. Create an agent and report one through the ingestion API."}
                </TableCell>
              </TableRow>
            ) : (
              items.map((run: RunItem) => (
                <TableRow key={run.id}>
                  <TableCell>
                    <Link
                      to="/w/$workspaceSlug/runs/$runId"
                      params={{
                        workspaceSlug,
                        runId: run.id,
                      }}
                      className="flex flex-col gap-1 rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                    >
                      <span className="break-all font-medium">
                        {run.externalId ?? run.id.slice(0, 8)}
                      </span>
                      <span>
                        <RunStatusBadge status={run.status} />
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm">{run.agentName}</TableCell>
                  <TableCell className="text-sm tabular-nums text-muted-foreground">
                    {formatDateTime(run.startedAt)}
                  </TableCell>
                  <TableCell className="text-sm tabular-nums text-muted-foreground">
                    {formatDuration(run.startedAt, run.finishedAt)}
                  </TableCell>
                  <TableCell className="text-right text-sm tabular-nums">
                    {formatTokens(run.inputTokens)} /{" "}
                    {formatTokens(run.outputTokens)}
                  </TableCell>
                  <TableCell className="text-right text-sm tabular-nums">
                    {formatCost(run.costMicroUsd)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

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
    </div>
  );
};
