import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { RunsPage } from "@/features/run";
import { orpc } from "@/orpc/client";

export const runsSearchSchema = z.object({
  page: z.number().int().positive().default(1).catch(1),
  limit: z.number().int().positive().max(100).default(20).catch(20),
  status: z
    .enum(["running", "succeeded", "failed"])
    .optional()
    .catch(undefined),
  agentId: z.string().uuid().optional().catch(undefined),
  q: z.string().optional().catch(undefined),
});

export type RunsSearchParams = z.infer<typeof runsSearchSchema>;

const RunsRoute = (): React.ReactNode => {
  return <RunsPage />;
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/runs/")({
  validateSearch: runsSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, context, params }) => {
    await context.queryClient.ensureQueryData(
      orpc.run.list.queryOptions({
        input: {
          workspaceSlug: params.workspaceSlug,
          page: deps.page,
          limit: deps.limit,
          status: deps.status,
          agentId: deps.agentId,
          search: deps.q,
        },
      }),
    );
  },
  component: RunsRoute,
});
