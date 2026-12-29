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
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Link
        to="/w/$workspaceSlug/runs"
        params={{ workspaceSlug }}
        search={{ status: "running" }}
        className="rounded-xl border bg-card p-4 transition-colors hover:border-primary/30 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            Running runs
          </p>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ActivityIcon className="size-4" aria-hidden="true" />
          </span>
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
        className="rounded-xl border bg-card p-4 transition-colors hover:border-primary/30 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            Pending approvals
          </p>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ClipboardCheckIcon className="size-4" aria-hidden="true" />
          </span>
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
        className="rounded-xl border bg-card p-4 transition-colors hover:border-primary/30 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            Failed runs (24h)
          </p>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <AlertTriangleIcon className="size-4" aria-hidden="true" />
          </span>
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
        className="rounded-xl border bg-card p-4 transition-colors hover:border-primary/30 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            Latest eval pass rate
          </p>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FlaskConicalIcon className="size-4" aria-hidden="true" />
          </span>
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
