import { useEffect, useState } from "react";

import { useNavigate, useSearch } from "@tanstack/react-router";
import { SearchIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const AgentFilter = (): React.ReactNode => {
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/agents/",
  });
  const navigate = useNavigate({ from: "/w/$workspaceSlug/agents/" });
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
    return () => {
      clearTimeout(handler);
    };
  }, [searchTerm, searchParams, navigate]);

  const handleClear = (): void => {
    setSearchTerm("");
    void navigate({
      search: { ...searchParams, q: undefined, page: 1 },
    });
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
      <div className="relative w-full sm:max-w-sm">
        <SearchIcon
          className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="text"
          aria-label="Search agents"
          placeholder="Search agents by name or description..."
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          className="pl-8"
        />
      </div>
      {searchParams.q ? (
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
