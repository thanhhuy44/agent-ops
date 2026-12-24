import { createFileRoute } from "@tanstack/react-router";

const AgentsPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Agents</h1>
      <p className="text-sm text-muted-foreground">Registered agents.</p>
    </div>
  );
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/agents/")(
  {
    component: AgentsPage,
  },
);
