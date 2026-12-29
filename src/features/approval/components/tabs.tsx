import { useNavigate, useSearch } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

import { type ApprovalTab, useApprovalContext } from "../context";

const TABS: readonly { id: ApprovalTab; label: string }[] = [
  { id: "pending", label: "Pending" },
  { id: "history", label: "History" },
] as const;

export const ApprovalTabs = (): React.ReactNode => {
  const { tab } = useApprovalContext();
  const searchParams = useSearch({
    from: "/_authenicated/w/$workspaceSlug/approvals/",
  });
  const navigate = useNavigate({ from: "/w/$workspaceSlug/approvals/" });

  const handleSelect = (next: ApprovalTab): void => {
    if (next === tab) {
      return;
    }
    void navigate({
      search: { ...searchParams, tab: next, page: 1 },
    });
  };

  return (
    <div
      className="flex w-fit items-center gap-1 rounded-lg border bg-muted/40 p-1"
      role="tablist"
      aria-label="Approval views"
    >
      {TABS.map((item) => {
        const active = item.id === tab;
        return (
          <Button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            variant={active ? "default" : "outline"}
            size="sm"
            onClick={() => handleSelect(item.id)}
          >
            {item.label}
          </Button>
        );
      })}
    </div>
  );
};
