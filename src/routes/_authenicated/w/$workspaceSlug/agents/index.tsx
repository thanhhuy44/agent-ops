import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AgentsPage } from "@/features/agent";
import { orpc } from "@/orpc/client";

export const agentsSearchSchema = z.object({
  page: z.number().int().positive().default(1).catch(1),
  limit: z.number().int().positive().max(100).default(20).catch(20),
  q: z.string().optional().catch(undefined),
});

export type AgentsSearchParams = z.infer<typeof agentsSearchSchema>;

const AgentsRoute = (): React.ReactNode => {
  return <AgentsPage />;
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/agents/")(
  {
    validateSearch: agentsSearchSchema,
    loaderDeps: ({ search }) => search,
    loader: async ({ deps, context, params }) => {
      await context.queryClient.ensureQueryData(
        orpc.agent.list.queryOptions({
          input: {
            workspaceSlug: params.workspaceSlug,
            page: deps.page,
            limit: deps.limit,
            search: deps.q,
          },
        }),
      );
    },
    component: AgentsRoute,
  },
);
