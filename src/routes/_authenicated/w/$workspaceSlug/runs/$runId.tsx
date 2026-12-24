import { createFileRoute } from "@tanstack/react-router";

import { RunDetailPage } from "@/features/run/detail";
import { orpc } from "@/orpc/client";

const RunDetailRoute = (): React.ReactNode => {
  const params = Route.useParams();
  return (
    <RunDetailPage workspaceSlug={params.workspaceSlug} runId={params.runId} />
  );
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/runs/$runId",
)({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(
      orpc.run.get.queryOptions({
        input: {
          workspaceSlug: params.workspaceSlug,
          id: params.runId,
        },
      }),
    );
  },
  component: RunDetailRoute,
});
