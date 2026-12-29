import { useNavigate, useSearch } from "@tanstack/react-router";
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
import { formatDateTime } from "@/lib/format";

import { type AuditEntry, useAuditContext } from "../context";

const actorLabel = (entry: AuditEntry): string => {
  if (entry.actorName) {
    return entry.actorEmail
      ? `${entry.actorName} (${entry.actorEmail})`
      : entry.actorName;
  }
  if (entry.actorAgentId) {
    return `Agent ${entry.actorAgentId.slice(0, 8)}`;
  }
  if (entry.actorUserId) {
    return `User ${entry.actorUserId.slice(0, 8)}`;
  }
  return "System";
};

export const AuditTable = (): React.ReactNode => {
  const { listQuery } = useAuditContext();
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/audit/",
  });
  const navigate = useNavigate({ from: "/w/$workspaceSlug/audit/" });

  const { data: response, isLoading, isError } = listQuery;
  const entries = response?.data ?? [];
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
        <p className="font-medium">Failed to load audit log.</p>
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
              <TableHead className="w-[180px]">Time</TableHead>
              <TableHead className="w-[220px]">Actor</TableHead>
              <TableHead className="w-[200px]">Action</TableHead>
              <TableHead className="w-[180px]">Target</TableHead>
              <TableHead>Metadata</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && entries.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="h-32 text-center text-muted-foreground"
                >
                  Loading audit log...
                </TableCell>
              </TableRow>
            ) : entries.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="h-32 text-center text-muted-foreground"
                >
                  {searchParams.action
                    ? "No audit entries match this action."
                    : "No audit entries yet."}
                </TableCell>
              </TableRow>
            ) : (
              entries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="text-sm tabular-nums text-muted-foreground">
                    {formatDateTime(entry.createdAt)}
                  </TableCell>
                  <TableCell className="max-w-xs whitespace-normal break-words text-sm">
                    {actorLabel(entry)}
                  </TableCell>
                  <TableCell>
                    <code className="whitespace-normal break-all font-mono text-xs">
                      {entry.action}
                    </code>
                  </TableCell>
                  <TableCell className="text-sm">
                    <span>{entry.targetType}</span>
                    {entry.targetId ? (
                      <span className="block break-all font-mono text-xs text-muted-foreground">
                        {entry.targetId}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {Object.keys(entry.metadata ?? {}).length === 0 ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : (
                      <details>
                        <summary className="cursor-pointer rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70">
                          View JSON
                        </summary>
                        <pre className="mt-1 max-h-48 max-w-md overflow-auto rounded-lg border bg-muted p-2 font-mono text-xs">
                          {JSON.stringify(entry.metadata, null, 2)}
                        </pre>
                      </details>
                    )}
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
          entries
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
