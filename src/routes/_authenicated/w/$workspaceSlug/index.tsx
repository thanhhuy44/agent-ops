import { createFileRoute } from "@tanstack/react-router";

const OverviewPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
      <p className="text-sm text-muted-foreground">Workspace overview.</p>
    </div>
  );
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/")({
  component: OverviewPage,
});
