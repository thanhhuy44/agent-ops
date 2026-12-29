import { AlertTriangleIcon, MessageSquareIcon, WrenchIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";

import { useRunDetailContext } from "../context/detail";

const eventIcon = (type: string): React.ReactNode => {
  switch (type) {
    case "tool_call":
    case "tool_result":
      return <WrenchIcon className="size-4" aria-hidden="true" />;
    case "error":
      return (
        <AlertTriangleIcon
          className="size-4 text-destructive"
          aria-hidden="true"
        />
      );
    default:
      return <MessageSquareIcon className="size-4" aria-hidden="true" />;
  }
};

const eventLabel = (type: string): string => {
  switch (type) {
    case "tool_call":
      return "Tool call";
    case "tool_result":
      return "Tool result";
    case "error":
      return "Error";
    default:
      return "Message";
  }
};

export const RunTimeline = (): React.ReactNode => {
  const { runQuery } = useRunDetailContext();
  const run = runQuery.data;

  if (!run) {
    return null;
  }

  if (run.events.length === 0) {
    return (
      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">Timeline</h2>
        <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No events recorded yet.
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">Timeline</h2>
      <div className="space-y-2">
        {run.events.map((event) => (
          <div
            key={event.id}
            className="min-w-0 rounded-xl border bg-card p-3"
            data-testid={`event-${event.type}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {eventIcon(event.type)}
                <Badge variant="outline">{eventLabel(event.type)}</Badge>
                {event.name ? (
                  <span className="font-mono text-sm break-all font-medium">
                    {event.name}
                  </span>
                ) : null}
              </div>
              <time
                className="shrink-0 text-xs tabular-nums text-muted-foreground"
                dateTime={new Date(event.createdAt).toISOString()}
                title={new Date(event.createdAt).toUTCString()}
              >
                {formatDateTime(event.createdAt)}
              </time>
            </div>
            <details className="group mt-2">
              <summary className="cursor-pointer rounded-sm text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70">
                Payload JSON
              </summary>
              <pre className="mt-2 max-h-80 max-w-full overflow-auto rounded-lg border bg-muted p-3 font-mono text-xs">
                {JSON.stringify(event.payload ?? {}, null, 2)}
              </pre>
            </details>
          </div>
        ))}
      </div>
    </section>
  );
};
