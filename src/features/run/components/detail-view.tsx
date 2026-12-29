import { useRunDetailContext } from "../context/detail";
import { RunPendingApprovals } from "./pending-approvals";
import { RunDetailHeader, UsageCards } from "./run-detail";
import { RunTimeline } from "./timeline";

export const RunDetailView = (): React.ReactNode => {
  const { runQuery } = useRunDetailContext();

  if (runQuery.isLoading && !runQuery.data) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-xl border bg-muted/50"
            />
          ))}
        </div>
      </div>
    );
  }

  if (runQuery.isError && !runQuery.data) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive">
        <p className="font-medium">Failed to load run.</p>
        <p className="mt-1 text-sm opacity-80">
          {runQuery.error?.message ?? "Please try refreshing the page."}
        </p>
      </div>
    );
  }

  const run = runQuery.data;
  if (!run) {
    return null;
  }

  return (
    <div className="space-y-5">
      <RunDetailHeader />
      <UsageCards
        inputTokens={run.inputTokens}
        outputTokens={run.outputTokens}
        costMicroUsd={run.costMicroUsd}
        startedAt={run.startedAt}
        finishedAt={run.finishedAt}
      />
      <RunTimeline />
      <RunPendingApprovals />
    </div>
  );
};
