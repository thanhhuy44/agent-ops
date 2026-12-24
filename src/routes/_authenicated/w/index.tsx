import { createFileRoute, redirect } from "@tanstack/react-router";

import { orpc } from "@/orpc/client";

const WorkspaceRedirecting = (): React.ReactNode => {
  return (
    <div className="p-8 text-sm text-muted-foreground">
      Loading your workspaces...
    </div>
  );
};

export const Route = createFileRoute("/_authenicated/w/")({
  loader: async ({ context }) => {
    const workspaces = await context.queryClient.ensureQueryData(
      orpc.workspace.listMine.queryOptions(),
    );
    const first = workspaces[0];
    if (!first) {
      throw redirect({ to: "/" });
    }
    throw redirect({
      to: "/w/$workspaceSlug",
      params: { workspaceSlug: first.slug },
    });
  },
  component: WorkspaceRedirecting,
});
