import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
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

import { type ApprovalItem, useApprovalContext } from "../context";

const StatusBadge = ({
  status,
}: {
  status: ApprovalItem["status"];
}): React.ReactNode => {
  switch (status) {
    case "approved":
      return (
        <Badge className="bg-emerald-600/10 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-400">
          Approved
        </Badge>
      );
    case "rejected":
      return <Badge variant="destructive">Rejected</Badge>;
    case "expired":
      return <Badge variant="secondary">Expired</Badge>;
    default:
      return (
        <Badge className="bg-amber-600/10 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
          Pending
        </Badge>
      );
  }
};

const ArgumentsBlock = ({
  approval,
}: {
  approval: ApprovalItem;
}): React.ReactNode => {
  return (
    <details className="mt-1">
      <summary className="cursor-pointer rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70">
        Arguments JSON
      </summary>
      <pre className="mt-1 max-h-48 max-w-md overflow-auto rounded-lg border bg-muted p-2 font-mono text-xs">
        {JSON.stringify(approval.arguments ?? {}, null, 2)}
      </pre>
    </details>
  );
};

export const ApprovalTable = (): React.ReactNode => {
  const {
    tab,
    listQuery,
    setSelectedApproval,
    setAction,
    decideMutation,
    workspaceSlug,
  } = useApprovalContext();
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/approvals/",
  });
  const navigate = useNavigate({ from: "/w/$workspaceSlug/approvals/" });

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
        <p className="font-medium">Failed to load approvals.</p>
        <p className="mt-1 text-sm opacity-80">
          Please try refreshing the page.
        </p>
      </div>
    );
  }

  const columnCount = tab === "pending" ? 5 : 6;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tool call</TableHead>
              <TableHead>Run</TableHead>
              <TableHead>Requested</TableHead>
              {tab === "pending" ? (
                <TableHead>Expires</TableHead>
              ) : (
                <>
                  <TableHead>Status</TableHead>
                  <TableHead>Decided by</TableHead>
                </>
              )}
              {tab === "pending" ? (
                <TableHead className="text-right">Actions</TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columnCount}
                  className="h-32 text-center text-muted-foreground"
                >
                  Loading approvals...
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columnCount}
                  className="h-32 text-center text-muted-foreground"
                >
                  {tab === "pending"
                    ? "No pending approvals. You're all caught up."
                    : "No approval decisions yet."}
                </TableCell>
              </TableRow>
            ) : (
              items.map((approval) => (
                <TableRow key={approval.id}>
                  <TableCell>
                    <p className="max-w-xs whitespace-normal break-all font-mono text-sm font-medium">
                      {approval.toolName}
                    </p>
                    <p className="max-w-xs whitespace-normal break-words text-xs text-muted-foreground">
                      {approval.summary ?? "No summary"}
                    </p>
                    <ArgumentsBlock approval={approval} />
                  </TableCell>
                  <TableCell>
                    <Link
                      to="/w/$workspaceSlug/runs/$runId"
                      params={{
                        workspaceSlug,
                        runId: approval.runId,
                      }}
                      className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                    >
                      {approval.runExternalId ?? approval.runId.slice(0, 8)}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {approval.agentName}
                    </p>
                  </TableCell>
                  <TableCell className="text-sm tabular-nums text-muted-foreground">
                    {formatDateTime(approval.requestedAt)}
                  </TableCell>
                  {tab === "pending" ? (
                    <>
                      <TableCell className="text-sm tabular-nums text-muted-foreground">
                        {formatDateTime(approval.expiresAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            size="sm"
                            disabled={decideMutation.isPending}
                            onClick={() => {
                              setSelectedApproval(approval);
                              setAction("approve");
                            }}
                          >
                            <CheckIcon className="size-4" aria-hidden="true" />
                            Approve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={decideMutation.isPending}
                            onClick={() => {
                              setSelectedApproval(approval);
                              setAction("reject");
                            }}
                          >
                            <XIcon className="size-4" aria-hidden="true" />
                            Reject
                          </Button>
                        </div>
                      </TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell>
                        <StatusBadge status={approval.status} />
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">
                          {approval.deciderName ?? "System"}
                        </p>
                        <p className="text-xs tabular-nums text-muted-foreground">
                          {approval.decidedAt
                            ? formatDateTime(approval.decidedAt)
                            : "—"}
                        </p>
                        {approval.decisionReason ? (
                          <p className="mt-1 max-w-xs whitespace-normal break-words text-xs text-muted-foreground">
                            “{approval.decisionReason}”
                          </p>
                        ) : null}
                      </TableCell>
                    </>
                  )}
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
          approvals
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
