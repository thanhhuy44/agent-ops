import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";

import {
  formatCost,
  formatDateTime,
  formatDuration,
  formatTokens,
} from "@/lib/format";

import { useRunDetailContext } from "../context/detail";
import { RunStatusBadge } from "./status-badge";

export const UsageCards = ({
  inputTokens,
  outputTokens,
  costMicroUsd,
  startedAt,
  finishedAt,
}: {
  inputTokens: number | null;
  outputTokens: number | null;
  costMicroUsd: number;
  startedAt: Date | string;
  finishedAt: Date | string | null;
}): React.ReactNode => {
  const cards = [
    { label: "Input tokens", value: formatTokens(inputTokens) },
    { label: "Output tokens", value: formatTokens(outputTokens) },
    { label: "Cost", value: formatCost(costMicroUsd) },
    { label: "Duration", value: formatDuration(startedAt, finishedAt) },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="rounded-xl border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {card.label}
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums">
            {card.value}
          </p>
        </div>
      ))}
    </div>
  );
};

export const RunDetailHeader = (): React.ReactNode => {
  const { runQuery, workspaceSlug } = useRunDetailContext();
  const run = runQuery.data;

  if (!run) {
    return null;
  }

  return (
    <div className="space-y-4">
      <Link
        to="/w/$workspaceSlug/runs"
        params={{ workspaceSlug }}
        className="inline-flex w-fit items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Back to runs
      </Link>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight break-all">
              {run.externalId ?? `Run ${run.id.slice(0, 8)}`}
            </h1>
            <RunStatusBadge status={run.status} />
          </div>
          <p className="text-sm break-words text-muted-foreground">
            Agent{" "}
            <span className="font-medium text-foreground">{run.agentName}</span>{" "}
            · started {formatDateTime(run.startedAt)}
            {run.finishedAt
              ? ` · finished ${formatDateTime(run.finishedAt)}`
              : ""}
          </p>
          <p className="font-mono text-xs break-all text-muted-foreground">
            {run.id}
          </p>
        </div>
      </div>
      {run.error ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-medium">Run error</p>
          <p className="mt-1 whitespace-pre-wrap">{run.error}</p>
        </div>
      ) : null}
    </div>
  );
};
