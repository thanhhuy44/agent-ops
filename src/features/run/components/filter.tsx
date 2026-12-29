import { useEffect, useState } from "react";

import { useNavigate, useSearch } from "@tanstack/react-router";
import { SearchIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useRunContext } from "../context";

export const RunFilter = (): React.ReactNode => {
  const { agents } = useRunContext();
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/runs/",
  });
  const navigate = useNavigate({ from: "/w/$workspaceSlug/runs/" });
  const [searchTerm, setSearchTerm] = useState<string>(searchParams.q ?? "");

  useEffect(() => {
    setSearchTerm(searchParams.q ?? "");
  }, [searchParams.q]);

  useEffect(() => {
    const handler = setTimeout(() => {
      const trimmed = searchTerm.trim();
      const currentParam = searchParams.q ?? "";
      if (trimmed !== currentParam) {
        void navigate({
          search: {
            ...searchParams,
            q: trimmed || undefined,
            page: 1,
          },
        });
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm, searchParams, navigate]);

  const handleStatusChange = (value: string | null): void => {
    void navigate({
      search: {
        ...searchParams,
        status:
          value && value !== "all"
            ? (value as typeof searchParams.status)
            : undefined,
        page: 1,
      },
    });
  };

  const handleAgentChange = (value: string | null): void => {
    void navigate({
      search: {
        ...searchParams,
        agentId: value && value !== "all" ? value : undefined,
        page: 1,
      },
    });
  };

  const handleClear = (): void => {
    setSearchTerm("");
    void navigate({
      search: {
        ...searchParams,
        q: undefined,
        status: undefined,
        agentId: undefined,
        page: 1,
      },
    });
  };

  const hasActiveFilters = Boolean(
    searchTerm || searchParams.status || searchParams.agentId,
  );

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
      <div className="relative w-full sm:max-w-sm">
        <SearchIcon
          className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="text"
          aria-label="Search runs"
          placeholder="Search by external ID..."
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          className="pl-8"
        />
      </div>

      <Select
        value={searchParams.status ?? "all"}
        onValueChange={handleStatusChange}
      >
        <SelectTrigger
          aria-label="Filter by status"
          className="w-full sm:w-[150px]"
        >
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          <SelectItem value="running">Running</SelectItem>
          <SelectItem value="succeeded">Succeeded</SelectItem>
          <SelectItem value="failed">Failed</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={searchParams.agentId ?? "all"}
        onValueChange={handleAgentChange}
      >
        <SelectTrigger
          aria-label="Filter by agent"
          className="w-full sm:w-[170px]"
        >
          <SelectValue placeholder="All agents" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All agents</SelectItem>
          {agents.map((agent) => (
            <SelectItem key={agent.id} value={agent.id}>
              {agent.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasActiveFilters ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleClear}
          className="w-fit text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-4" aria-hidden="true" />
          Reset
        </Button>
      ) : null}
    </div>
  );
};
