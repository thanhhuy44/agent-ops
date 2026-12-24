import { createFileRoute } from "@tanstack/react-router";

const EvalDetailPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Eval suite</h1>
      <p className="text-sm text-muted-foreground">Suite details.</p>
    </div>
  );
};

export const Route = createFileRoute(
  "/_authenicated/w/$workspaceSlug/evals/$suiteId",
)({
  component: EvalDetailPage,
});
