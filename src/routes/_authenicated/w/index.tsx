import { createFileRoute } from "@tanstack/react-router";

import { WorkspaceRedirectPage } from "@/features/workspace";

export const Route = createFileRoute("/_authenicated/w/")({
  component: WorkspaceRedirectPage,
});
