import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { EvalsPage } from "@/features/eval";
import { orpc } from "@/orpc/client";

export const evalsSearchSchema = z.object({
  page: z.number().int().positive().default(1).catch(1),
  limit: z.number().int().positive().max(100).default(20).catch(20),
});

export type EvalsSearchParams = z.infer<typeof evalsSearchSchema>;

const EvalsRoute = (): React.ReactNode => {
  return <EvalsPage />;
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/evals/")({
  validateSearch: evalsSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, context, params }) => {
    await context.queryClient.ensureQueryData(
      orpc.eval.list.queryOptions({
        input: {
          workspaceSlug: params.workspaceSlug,
          page: deps.page,
          limit: deps.limit,
        },
      }),
    );
  },
  component: EvalsRoute,
});
