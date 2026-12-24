import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

const Home = (): React.ReactNode => {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="max-w-2xl space-y-4">
        <p className="text-sm font-medium uppercase tracking-widest text-muted-foreground">
          Agent Ops Console
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          The human control plane for AI agents
        </h1>
        <p className="text-lg text-muted-foreground">
          Agents report runs and tool calls, operators approve risky actions,
          and eval suites flag regressions against a baseline.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button render={<Link to="/login" />}>Sign in</Button>
        <Button variant="outline" render={<Link to="/login" />}>
          Live demo
        </Button>
      </div>
    </main>
  );
};

export const Route = createFileRoute("/")({
  component: Home,
});
