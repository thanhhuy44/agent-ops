import { createFileRoute } from "@tanstack/react-router";

import { OverviewPage } from "@/features/overview";
import { orpc } from "@/orpc/client";

const OverviewRoute = (): React.ReactNode => {
  return <OverviewPage />;
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(
        orpc.run.stats.queryOptions({
          input: { workspaceSlug: params.workspaceSlug },
        }),
      ),
      context.queryClient.ensureQueryData(
        orpc.approval.pendingCount.queryOptions({
          input: { workspaceSlug: params.workspaceSlug },
        }),
      ),
      context.queryClient.ensureQueryData(
        orpc.run.list.queryOptions({
          input: { workspaceSlug: params.workspaceSlug, page: 1, limit: 5 },
        }),
      ),
      context.queryClient.ensureQueryData(
        orpc.eval.latestPassRate.queryOptions({
          input: { workspaceSlug: params.workspaceSlug },
        }),
      ),
    ]);
  },
  component: OverviewRoute,
});
