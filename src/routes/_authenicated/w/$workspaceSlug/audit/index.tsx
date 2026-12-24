import { createFileRoute } from "@tanstack/react-router";

const AuditPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Audit</h1>
      <p className="text-sm text-muted-foreground">Audit log.</p>
    </div>
  );
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/audit/")({
  component: AuditPage,
});
