import { createFileRoute } from "@tanstack/react-router";

const RunsPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Runs</h1>
      <p className="text-sm text-muted-foreground">Agent runs.</p>
    </div>
  );
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/runs/")({
  component: RunsPage,
});
