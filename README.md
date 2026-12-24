# Agent Ops Console

A multi-workspace operations console for AI agents: agents report runs, tool
calls and approval requests over a REST ingestion API; operators watch run
timelines, approve or reject risky tool calls, and run evaluation suites that
flag regressions against a baseline.

Built with TanStack Start (React 19), oRPC, Drizzle ORM + PostgreSQL 16,
better-auth, shadcn/ui and Tailwind CSS v4.

## Demo

- URL: (deployed link added at final deploy)
- Email: `demo@agent-ops.local`
- Password: `demo-password-2027`

The live demo is shared and resets daily via a Coolify scheduled task, so
approvals and eval edits made by visitors are restored.

## Local setup

```bash
bun install
cp .env.example .env.local
bun run db:migrate
bun run db:seed
bun dev
```

Run `bun run test`, `bun run lint`, `bun run typecheck` and `bun run build`
for verification. Full setup, environment, ingestion API and deployment
details are documented below in the completed README.
