import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { EvalDetailPage } from "@/features/eval/detail";
import { orpc } from "@/orpc/client";

export const evalSuiteDetailSearchSchema = z.object({
  page: z.number().int().positive().default(1).catch(1),
  limit: z.number().int().positive().max(100).default(10).catch(10),
});

export type EvalSuiteDetailSearchParams = z.infer<
  typeof evalSuiteDetailSearchSchema
>;

const EvalSuiteDetailRoute = (): React.ReactNode => {
  const params = Route.useParams();
  return (
    <EvalDetailPage
      workspaceSlug={params.workspaceSlug}
      suiteId={params.suiteId}
    />
  );
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/evals/$suiteId",
)({
  validateSearch: evalSuiteDetailSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(
        orpc.eval.get.queryOptions({
          input: { workspaceSlug: params.workspaceSlug, id: params.suiteId },
        }),
      ),
      context.queryClient.ensureQueryData(
        orpc.eval.runs.listBySuite.queryOptions({
          input: {
            workspaceSlug: params.workspaceSlug,
            suiteId: params.suiteId,
            page: deps.page,
            limit: deps.limit,
          },
        }),
      ),
    ]);
  },
  component: EvalSuiteDetailRoute,
});
