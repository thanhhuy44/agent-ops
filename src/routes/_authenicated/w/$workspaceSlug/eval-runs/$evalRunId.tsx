import { createFileRoute } from "@tanstack/react-router";

import { EvalRunPage } from "@/features/eval-run";
import { orpc } from "@/orpc/client";

const EvalRunRoute = (): React.ReactNode => {
  const params = Route.useParams();
  return (
    <EvalRunPage
      workspaceSlug={params.workspaceSlug}
      evalRunId={params.evalRunId}
    />
  );
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/eval-runs/$evalRunId",
)({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(
      orpc.eval.runs.getRun.queryOptions({
        input: {
          workspaceSlug: params.workspaceSlug,
          evalRunId: params.evalRunId,
        },
      }),
    );
  },
  component: EvalRunRoute,
});
