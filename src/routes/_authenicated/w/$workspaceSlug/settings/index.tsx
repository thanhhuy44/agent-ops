import { createFileRoute } from "@tanstack/react-router";

import { SettingsPage } from "@/features/settings";
import { orpc } from "@/orpc/client";

const SettingsRoute = (): React.ReactNode => {
  return <SettingsPage />;
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/settings/",
)({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(
      orpc.workspace.getBySlug.queryOptions({
        input: { slug: params.workspaceSlug },
      }),
    );
  },
  component: SettingsRoute,
});
