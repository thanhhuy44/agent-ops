import { createFileRoute } from "@tanstack/react-router";

const MembersPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
      <p className="text-sm text-muted-foreground">Workspace members.</p>
    </div>
  );
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/members/",
)({
  component: MembersPage,
});
