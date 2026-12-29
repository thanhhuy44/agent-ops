import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ClipboardCheckIcon,
  FlaskConicalIcon,
  RadioTowerIcon,
  ShieldCheckIcon,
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
    <main className="min-h-screen bg-background">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 py-8 sm:gap-16 sm:px-6 sm:py-16 lg:gap-20 lg:px-8 lg:py-24">
        <section className="max-w-3xl space-y-6">
          <p className="inline-flex items-center gap-2 text-sm font-medium tracking-wide text-muted-foreground">
            <ShieldCheckIcon
              className="size-4 text-primary"
              aria-hidden="true"
            />
            Agent Ops Console
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            The human control plane for AI agents
          </h1>
          <p className="max-w-2xl text-lg text-muted-foreground">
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

        <section className="grid gap-4 sm:grid-cols-3 sm:gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-xl border bg-card p-5 transition-colors hover:border-primary/30"
              >
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-semibold">{feature.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </section>
      </div>
    </main>
  );
};

export const Route = createFileRoute("/")({
  component: Home,
});
