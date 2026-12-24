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
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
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
            className="rounded-lg border bg-card p-3"
            data-testid={`event-${event.type}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {eventIcon(event.type)}
                <Badge variant="outline">{eventLabel(event.type)}</Badge>
                {event.name ? (
                  <span className="font-mono text-sm font-medium">
                    {event.name}
                  </span>
                ) : null}
              </div>
              <time
                className="text-xs text-muted-foreground"
                dateTime={new Date(event.createdAt).toISOString()}
                title={new Date(event.createdAt).toUTCString()}
              >
                {formatDateTime(event.createdAt)}
              </time>
            </div>
            <details className="mt-2 group">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">
                Payload JSON
              </summary>
              <pre className="mt-2 max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs">
                {JSON.stringify(event.payload ?? {}, null, 2)}
              </pre>
            </details>
          </div>
        ))}
      </div>
    </section>
  );
};
