import { createFileRoute } from "@tanstack/react-router";

import { MembersPage } from "@/features/member";
import { orpc } from "@/orpc/client";

const MembersRoute = (): React.ReactNode => {
  return <MembersPage />;
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/members/",
)({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(
        orpc.workspace.getBySlug.queryOptions({
          input: { slug: params.workspaceSlug },
        }),
      ),
      context.queryClient.ensureQueryData(
        orpc.member.list.queryOptions({
          input: { workspaceSlug: params.workspaceSlug },
        }),
      ),
      context.queryClient.ensureQueryData(
        orpc.member.invite.list.queryOptions({
          input: { workspaceSlug: params.workspaceSlug },
        }),
      ),
    ]);
  },
  component: MembersRoute,
});
