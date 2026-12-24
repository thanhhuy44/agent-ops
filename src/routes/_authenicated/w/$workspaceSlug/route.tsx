import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { ShellPage } from "@/features/shell";
import { orpc } from "@/orpc/client";

const WorkspaceLayout = (): React.ReactNode => {
  const { workspace } = Route.useLoaderData();
  const { user } = Route.useRouteContext();

  return (
    <ShellPage
      user={{ id: user.id, name: user.name, email: user.email }}
      workspace={{
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        role: workspace.role,
      }}
    >
      <Outlet />
    </ShellPage>
  );
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug")({
  loader: async ({ params, context }) => {
    try {
      const workspace = await context.queryClient.ensureQueryData(
        orpc.workspace.getBySlug.queryOptions({
          input: { slug: params.workspaceSlug },
        }),
      );
      return { workspace };
    } catch {
      throw redirect({ to: "/w" });
    }
  },
  component: WorkspaceLayout,
});
