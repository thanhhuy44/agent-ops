import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RunStatusBadge } from "@/features/run/components/status-badge";
import { formatCost, formatDateTime, formatDuration } from "@/lib/format";

import { useOverviewContext } from "../context";

export const RecentRuns = (): React.ReactNode => {
  const { recentRunsQuery, workspaceSlug } = useOverviewContext();
  const { data, isLoading, isError } = recentRunsQuery;
  const runs = data?.data ?? [];

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Recent runs</h2>
        <Link
          to="/w/$workspaceSlug/runs"
          params={{ workspaceSlug }}
          className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
        >
          View all runs
          <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isError ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          Failed to load recent runs.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Run</TableHead>
                <TableHead>Agent</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead className="text-right">Cost</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && runs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-24 text-center text-muted-foreground"
                  >
                    Loading recent runs...
                  </TableCell>
                </TableRow>
              ) : runs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-24 text-center text-muted-foreground"
                  >
                    No runs yet. Create an agent and report a run through the
                    ingestion API.
                  </TableCell>
                </TableRow>
              ) : (
                runs.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell>
                      <Link
                        to="/w/$workspaceSlug/runs/$runId"
                        params={{ workspaceSlug, runId: run.id }}
                        className="flex items-center gap-2 rounded-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                      >
                        {run.externalId ?? run.id.slice(0, 8)}
                        <RunStatusBadge status={run.status} />
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm">{run.agentName}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(run.startedAt)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDuration(run.startedAt, run.finishedAt)}
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      {formatCost(run.costMicroUsd)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
};
