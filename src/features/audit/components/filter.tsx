import { useEffect, useState } from "react";

import { useNavigate, useSearch } from "@tanstack/react-router";
import { SearchIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const AuditFilter = (): React.ReactNode => {
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/audit/",
  });
  const navigate = useNavigate({ from: "/w/$workspaceSlug/audit/" });
  const [actionTerm, setActionTerm] = useState<string>(
    searchParams.action ?? "",
  );

  useEffect(() => {
    setActionTerm(searchParams.action ?? "");
  }, [searchParams.action]);

  useEffect(() => {
    const handler = setTimeout(() => {
      const trimmed = actionTerm.trim();
      const current = searchParams.action ?? "";
      if (trimmed !== current) {
        void navigate({
          search: {
            ...searchParams,
            action: trimmed || undefined,
            page: 1,
          },
        });
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [actionTerm, searchParams, navigate]);

  const handleClear = (): void => {
    setActionTerm("");
    void navigate({
      search: { ...searchParams, action: undefined, page: 1 },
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
          aria-label="Filter audit by action"
          placeholder="Filter by action (e.g. approval.approved)"
          value={actionTerm}
          onChange={(event) => setActionTerm(event.target.value)}
          className="pl-8"
        />
      </div>
      {searchParams.action ? (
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
