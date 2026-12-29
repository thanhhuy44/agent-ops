import { Link, useLocation } from "@tanstack/react-router";
import {
  ActivityIcon,
  BotIcon,
  ClipboardCheckIcon,
  FlaskConicalIcon,
  GaugeIcon,
  ScrollTextIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

import { useShellContext } from "../context";

export interface NavItem {
  label: string;
  to:
    | "/w/$workspaceSlug"
    | "/w/$workspaceSlug/runs"
    | "/w/$workspaceSlug/approvals"
    | "/w/$workspaceSlug/agents"
    | "/w/$workspaceSlug/evals"
    | "/w/$workspaceSlug/members"
    | "/w/$workspaceSlug/audit"
    | "/w/$workspaceSlug/settings";
  icon: typeof GaugeIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Overview", to: "/w/$workspaceSlug", icon: GaugeIcon },
  { label: "Runs", to: "/w/$workspaceSlug/runs", icon: ActivityIcon },
  {
    label: "Approvals",
    to: "/w/$workspaceSlug/approvals",
    icon: ClipboardCheckIcon,
  },
  { label: "Agents", to: "/w/$workspaceSlug/agents", icon: BotIcon },
  { label: "Evals", to: "/w/$workspaceSlug/evals", icon: FlaskConicalIcon },
  { label: "Members", to: "/w/$workspaceSlug/members", icon: UsersIcon },
  { label: "Audit", to: "/w/$workspaceSlug/audit", icon: ScrollTextIcon },
  { label: "Settings", to: "/w/$workspaceSlug/settings", icon: SettingsIcon },
] as const;

const isActivePath = (
  pathname: string,
  workspaceSlug: string,
  to: NavItem["to"],
): boolean => {
  const base = `/w/${workspaceSlug}`;
  if (to === "/w/$workspaceSlug") {
    return pathname === base || pathname === `${base}/`;
  }
  const suffix = to.replace("/w/$workspaceSlug", "");
  return (
    pathname === `${base}${suffix}` || pathname.startsWith(`${base}${suffix}/`)
  );
};

export const WorkspaceNav = (): React.ReactNode => {
  const { workspace, pendingCountQuery } = useShellContext();
  const location = useLocation();
  const pathname = location.pathname;
  const pendingCount = pendingCountQuery.data ?? 0;

  return (
    <nav
      aria-label="Workspace navigation"
      className="flex gap-1 overflow-x-auto p-0.5 md:flex-col md:overflow-visible"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActivePath(pathname, workspace.slug, item.to);
        return (
          <Link
            key={item.label}
            to={item.to}
            params={{ workspaceSlug: workspace.slug }}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              active &&
                "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {item.label}
            {item.label === "Approvals" && pendingCount > 0 ? (
              <span
                aria-label={`${pendingCount} pending approvals`}
                className="ml-auto shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-xs font-medium text-primary-foreground tabular-nums"
              >
                {pendingCount}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
};
