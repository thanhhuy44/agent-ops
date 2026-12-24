import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AuditPage } from "@/features/audit";
import { orpc } from "@/orpc/client";

export const auditSearchSchema = z.object({
  page: z.number().int().positive().default(1).catch(1),
  limit: z.number().int().positive().max(100).default(20).catch(20),
  action: z.string().optional().catch(undefined),
});

export type AuditSearchParams = z.infer<typeof auditSearchSchema>;

const AuditRoute = (): React.ReactNode => {
  return <AuditPage />;
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/audit/")({
  validateSearch: auditSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, context, params }) => {
    await context.queryClient.ensureQueryData(
      orpc.audit.list.queryOptions({
        input: {
          workspaceSlug: params.workspaceSlug,
          page: deps.page,
          limit: deps.limit,
          action: deps.action,
        },
      }),
    );
  },
  component: AuditRoute,
});
