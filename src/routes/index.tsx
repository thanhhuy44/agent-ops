import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ClipboardCheckIcon,
  FlaskConicalIcon,
  RadioTowerIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: RadioTowerIcon,
    title: "Run ingestion API",
    description:
      "Agents report runs, tool calls and token usage through a versioned REST API with hashed workspace keys.",
  },
  {
    icon: ClipboardCheckIcon,
    title: "Human approval queue",
    description:
      "Risky tool calls pause for an explicit approve or reject decision with a reason and an audit trail.",
  },
  {
    icon: FlaskConicalIcon,
    title: "Eval regression gate",
    description:
      "Deterministic eval suites compare every run against a baseline and flag regressions in percentage points.",
  },
] as const;

const Home = (): React.ReactNode => {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center gap-12 px-6 py-16">
      <section className="max-w-2xl space-y-5">
        <p className="text-sm font-medium tracking-wide text-muted-foreground">
          Agent Ops Console
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          The human control plane for AI agents
        </h1>
        <p className="text-lg text-muted-foreground">
          Agents report runs and tool calls, operators approve risky actions,
          and eval suites flag regressions against a baseline.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button render={<Link to="/login" />}>Sign in</Button>
          <Button variant="outline" render={<Link to="/login" />}>
            Open live demo
          </Button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <div key={feature.title} className="rounded-xl border p-5">
              <Icon className="size-5" aria-hidden="true" />
              <h2 className="mt-3 font-semibold">{feature.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {feature.description}
              </p>
            </div>
          );
        })}
      </section>
    </main>
  );
};

export const Route = createFileRoute("/")({
  component: Home,
});
