import { createFileRoute } from "@tanstack/react-router";

const EvalRunPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Eval run</h1>
      <p className="text-sm text-muted-foreground">Eval run results.</p>
    </div>
  );
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/eval-runs/$evalRunId",
)({
  component: EvalRunPage,
});
