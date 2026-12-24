import { createFileRoute } from "@tanstack/react-router";

const ApprovalsPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Approvals</h1>
      <p className="text-sm text-muted-foreground">Human approval queue.</p>
    </div>
  );
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/approvals/",
)({
  component: ApprovalsPage,
});
