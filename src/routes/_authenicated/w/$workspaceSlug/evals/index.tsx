import { createFileRoute } from "@tanstack/react-router";

const EvalsPage = (): React.ReactNode => {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Evals</h1>
      <p className="text-sm text-muted-foreground">Evaluation suites.</p>
    </div>
  );
};

export const Route = createFileRoute("/_authenicated/w/$workspaceSlug/evals/")({
  component: EvalsPage,
});
