import { Link } from "@tanstack/react-router";
import {
  ActivityIcon,
  AlertTriangleIcon,
  ClipboardCheckIcon,
  FlaskConicalIcon,
} from "lucide-react";

import { useOverviewContext } from "../context";

export const OverviewCards = (): React.ReactNode => {
  const {
    workspaceSlug,
    statsQuery,
    pendingCountQuery,
    latestEvalPassRate,
    latestEvalLoading,
  } = useOverviewContext();

  const statsLoading = statsQuery.isLoading;
  const pendingLoading = pendingCountQuery.isLoading;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Link
        to="/w/$workspaceSlug/runs"
        params={{ workspaceSlug }}
        search={{ status: "running" }}
        className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            Running runs
          </p>
          <ActivityIcon
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
        <p className="mt-2 text-2xl font-semibold tabular-nums">
          {statsLoading
            ? "…"
            : statsQuery.isError
              ? "—"
              : (statsQuery.data?.runningCount ?? 0)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Currently in progress
        </p>
      </Link>

      <Link
        to="/w/$workspaceSlug/approvals"
        params={{ workspaceSlug }}
        className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            Pending approvals
          </p>
          <ClipboardCheckIcon
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
        <p className="mt-2 text-2xl font-semibold tabular-nums">
          {pendingLoading
            ? "…"
            : pendingCountQuery.isError
              ? "—"
              : (pendingCountQuery.data ?? 0)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Waiting for a human decision
        </p>
      </Link>

      <Link
        to="/w/$workspaceSlug/runs"
        params={{ workspaceSlug }}
        search={{ status: "failed" }}
        className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            Failed runs (24h)
          </p>
          <AlertTriangleIcon
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
        <p className="mt-2 text-2xl font-semibold tabular-nums">
          {statsLoading
            ? "…"
            : statsQuery.isError
              ? "—"
              : (statsQuery.data?.failed24hCount ?? 0)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">Last 24 hours</p>
      </Link>

      <Link
        to="/w/$workspaceSlug/evals"
        params={{ workspaceSlug }}
        className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            Latest eval pass rate
          </p>
          <FlaskConicalIcon
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
        <p className="mt-2 text-2xl font-semibold tabular-nums">
          {latestEvalLoading
            ? "…"
            : latestEvalPassRate === null
              ? "—"
              : `${latestEvalPassRate.toFixed(1)}%`}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {latestEvalPassRate === null
            ? "No eval runs yet"
            : "Most recent completed run"}
        </p>
      </Link>
    </div>
  );
};
