import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { ApprovalsPage } from "@/features/approval";
import { orpc } from "@/orpc/client";

export const approvalsSearchSchema = z.object({
  tab: z.enum(["pending", "history"]).default("pending").catch("pending"),
  page: z.number().int().positive().default(1).catch(1),
  limit: z.number().int().positive().max(100).default(20).catch(20),
});

export type ApprovalsSearchParams = z.infer<typeof approvalsSearchSchema>;

const ApprovalsRoute = (): React.ReactNode => {
  return <ApprovalsPage />;
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/approvals/",
)({
  validateSearch: approvalsSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, context, params }) => {
    await context.queryClient.ensureQueryData(
      orpc.approval.list.queryOptions({
        input:
          deps.tab === "history"
            ? {
                workspaceSlug: params.workspaceSlug,
                page: deps.page,
                limit: deps.limit,
                history: true,
              }
            : {
                workspaceSlug: params.workspaceSlug,
                page: deps.page,
                limit: deps.limit,
              },
      }),
    );
  },
  component: ApprovalsRoute,
});
