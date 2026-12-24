import { createFileRoute } from "@tanstack/react-router";

const RunDetailPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Run detail</h1>
      <p className="text-sm text-muted-foreground">Run timeline.</p>
    </div>
  );
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/runs/$runId",
)({
  component: RunDetailPage,
});
