import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  Edit2Icon,
  PlusIcon,
  RefreshCwIcon,
  ShieldOffIcon,
  Trash2Icon,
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

import { type AgentItem, useAgentContext } from "../context";

const KeyStatusBadge = ({ agent }: { agent: AgentItem }): React.ReactNode => {
  if (!agent.key) {
    return <Badge variant="secondary">No key</Badge>;
  }
  if (agent.key.revokedAt) {
    return <Badge variant="destructive">Revoked</Badge>;
  }
  return (
    <Badge className="bg-emerald-600/10 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-400">
      Active
    </Badge>
  );
};

export const AgentTable = (): React.ReactNode => {
  const { listQuery, setSelectedAgent, setAction } = useAgentContext();
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/agents/",
  });
  const navigate = useNavigate({ from: "/w/$workspaceSlug/agents/" });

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
        <p className="font-medium">Failed to load agents.</p>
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
              <TableHead className="w-[240px]">Agent</TableHead>
              <TableHead>API key</TableHead>
              <TableHead className="w-[170px]">Last used</TableHead>
              <TableHead className="w-[190px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="h-32 text-center text-muted-foreground"
                >
                  Loading agents...
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-32 text-center">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <p>
                      {searchParams.q
                        ? "No agents match your search."
                        : "No agents yet."}
                    </p>
                    {!searchParams.q ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedAgent(null);
                          setAction("create");
                        }}
                      >
                        <PlusIcon className="size-4" aria-hidden="true" />
                        Create your first agent
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              items.map((agent) => (
                <TableRow key={agent.id}>
                  <TableCell>
                    <p className="font-medium">{agent.name}</p>
                    <p className="max-w-xs truncate text-xs text-muted-foreground">
                      {agent.description || "No description"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <KeyStatusBadge agent={agent} />
                      {agent.key ? (
                        <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs">
                          {agent.key.keyPrefix}…
                        </code>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {agent.key?.lastUsedAt
                      ? formatDateTime(agent.key.lastUsedAt)
                      : "Never"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Edit agent"
                        onClick={() => {
                          setSelectedAgent(agent);
                          setAction("update");
                        }}
                      >
                        <Edit2Icon className="size-4" />
                        <span className="sr-only">Edit {agent.name}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Rotate API key"
                        onClick={() => {
                          setSelectedAgent(agent);
                          setAction("rotate");
                        }}
                      >
                        <RefreshCwIcon className="size-4" />
                        <span className="sr-only">Rotate key {agent.name}</span>
                      </Button>
                      {!agent.key?.revokedAt ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          title="Revoke API key"
                          onClick={() => {
                            setSelectedAgent(agent);
                            setAction("revoke");
                          }}
                        >
                          <ShieldOffIcon className="size-4" />
                          <span className="sr-only">
                            Revoke key {agent.name}
                          </span>
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:bg-destructive/10"
                        title="Delete agent"
                        onClick={() => {
                          setSelectedAgent(agent);
                          setAction("delete");
                        }}
                      >
                        <Trash2Icon className="size-4" />
                        <span className="sr-only">Delete {agent.name}</span>
                      </Button>
                    </div>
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
          agents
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
