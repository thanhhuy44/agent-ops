import { Link } from "@tanstack/react-router";
import { CheckCircle2Icon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";

import { useRunDetailContext } from "../context/detail";

export const RunPendingApprovals = (): React.ReactNode => {
  const { runQuery, workspaceSlug } = useRunDetailContext();
  const run = runQuery.data;

  if (!run) {
    return null;
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">
          Pending approvals
        </h2>
        <Link
          to="/w/$workspaceSlug/approvals"
          params={{ workspaceSlug }}
          className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
        >
          Open approval queue
        </Link>
      </div>
      {run.pendingApprovals.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          <CheckCircle2Icon className="size-4" aria-hidden="true" />
          No pending approvals for this run.
        </div>
      ) : (
        <div className="space-y-2">
          {run.pendingApprovals.map((approval) => (
            <div
              key={approval.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3"
            >
              <div className="min-w-0">
                <p className="font-mono text-sm break-all font-medium">
                  {approval.toolName}
                </p>
                <p className="text-xs break-words text-muted-foreground">
                  {approval.summary ?? "No summary"} · expires{" "}
                  {formatDateTime(approval.expiresAt)}
                </p>
              </div>
              <Badge className="shrink-0 bg-amber-600/10 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
                Pending
              </Badge>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
