import { LogOutIcon, ShieldCheckIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { useShellContext } from "../context";
import { WorkspaceNav } from "./nav";
import { WorkspaceSwitcher } from "./switcher";

export const Shell = ({
  children,
}: {
  children?: React.ReactNode;
}): React.ReactNode => {
  const { user, workspace, logoutMutation } = useShellContext();

  return (
    <div className="min-h-screen bg-muted/20">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r bg-background md:flex">
        <div className="flex h-14 items-center gap-2 border-b px-4">
          <ShieldCheckIcon className="size-5" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-tight">
            Agent Ops
          </span>
        </div>
        <div className="space-y-4 p-3">
          <WorkspaceSwitcher />
          <WorkspaceNav />
        </div>
        <div className="mt-auto space-y-2 border-t p-3">
          <div className="min-w-0 px-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
          >
            <LogOutIcon className="size-4" aria-hidden="true" />
            {logoutMutation.isPending ? "Signing out..." : "Sign out"}
          </Button>
        </div>
      </aside>

      <div className="md:pl-60">
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <ShieldCheckIcon className="size-5 shrink-0" aria-hidden="true" />
              <span className="hidden text-sm font-semibold sm:inline">
                Agent Ops
              </span>
            </div>
            <div className="hidden min-w-0 items-center gap-2 md:flex">
              <h2 className="truncate text-sm font-semibold">
                {workspace.name}
              </h2>
              <Badge variant="outline" className="capitalize">
                {workspace.role}
              </Badge>
            </div>
            <div className="flex items-center gap-2 md:hidden">
              <WorkspaceSwitcher />
            </div>
            <div className="flex items-center gap-2 md:hidden">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
              >
                <LogOutIcon className="size-4" />
              </Button>
            </div>
          </div>
          <div className="border-t px-2 py-1.5 md:hidden">
            <WorkspaceNav />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
};
