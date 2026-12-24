# Agent Ops Console

A multi-workspace operations console for AI agents. Agents report runs, tool
calls, approval requests and token usage over a REST ingestion API; operators
watch run timelines, approve or reject risky tool calls, and run deterministic
evaluation suites that flag regressions against a baseline.

Built with TanStack Start (React 19), oRPC, Drizzle ORM + PostgreSQL 16,
better-auth, shadcn/ui (Base UI), Tailwind CSS v4 and Vitest + Playwright.

Repository: <https://github.com/thanhhuy44/agent-ops>

## Live demo

- URL: **<https://agent-ops.filixer.uk>**
- Email: `demo@agent-ops.local`
- Password: `demo-password-2027`

The live demo is **shared** and resets **daily** through a Coolify scheduled
task (`bun run demo:reset`, cron `0 20 * * *` in the server's UTC timezone =
**03:00 Asia/Ho_Chi_Minh**). Approvals, runs and eval edits made by visitors
are restored each day. Use the seeded `support-agent` / `research-agent` keys
from your own local seed run for API experiments; the Demo Workspace is
recreated from scratch by the reset.

## Screenshots

Runs timeline with expandable tool-call JSON:

![Runs timeline](docs/screenshots/runs-timeline.png)

Eval run detail with regression alert against the suite baseline:

![Eval regression](docs/screenshots/eval-regression.png)

## Architecture

```text
  AI agent / worker                              Operator browser
        │                                               │
        │  POST /api/v1/runs ...                        │  session cookie
        │  Authorization: Bearer aok_...                │  (better-auth)
        ▼                                               ▼
┌──────────────────────────────┐          ┌──────────────────────────────┐
│ /api/v1 ingestion (oRPC       │          │ TanStack Start routes + oRPC │
│ OpenAPI handler)              │          │ session procedures           │
│ • key prefix + SHA-256 auth   │          │ • runs / approvals / agents  │
│ • runs, events, finish        │          │ • evals / members / audit    │
│ • approval request + poll     │          │ • workspace-scoped by slug   │
└──────────────┬───────────────┘          └──────────────┬───────────────┘
               │                                          │
               └──────────────────┬───────────────────────┘
                                  ▼
                     ┌─────────────────────────┐
                     │ PostgreSQL 16 (Drizzle) │
                     │ workspaces, agents,     │
                     │ runs, events, approvals,│
                     │ audit logs, eval suites │
                     │ cases, runs, results    │
                     └─────────────────────────┘
```

- **Workspace isolation:** every internal procedure resolves the session and
  the active workspace by URL slug, then checks membership. Cross-workspace
  resource access returns `NOT_FOUND` (404), never an existence-leaking 403.
- **API keys:** `aok_` + 32 random bytes (47 chars). Only the first 12 chars
  (`keyPrefix`) and SHA-256 hash are stored. Rotation invalidates the old key
  immediately; revoked keys return `401 invalid_api_key`; `lastUsedAt` is
  updated on each authenticated call.
- **Approvals:** conditional `UPDATE ... WHERE status = 'pending'` makes
  concurrent decisions safe (one wins, the rest get
  `409 approval_not_pending`). Lazy expiry sweeps run before listing, polling
  and deciding; each transition writes one audit row.
- **Evals:** synchronous execution under a PostgreSQL partial unique index
  (`one running eval per workspace`) and an in-process concurrency cap of 2.
  Per-case timeouts use `EVAL_TIMEOUT_MS`; the suite-wide deadline is 60 s.
  Remaining unstarted cases are stored as `fail` with reason `suite_timeout`.
- **No background worker, Redis, WebSocket/SSE, file storage or LLM chat UI**
  (see non-goals below). Polling only.

## Local setup

Requirements: [Bun](https://bun.sh), PostgreSQL 16, and optionally Docker.

```bash
bun install
cp .env.example .env.local
# edit DATABASE_URL / TEST_DATABASE_URL / BETTER_AUTH_SECRET in .env.local

bun run db:migrate      # apply migrations from drizzle/
bun run db:seed         # idempotent demo workspace + data (prints API keys once)
bun dev                 # http://localhost:3000
```

Sign in with `demo@agent-ops.local` / `demo-password-2027`.

Useful commands:

| Command                              | Description                                                      |
| ------------------------------------ | ---------------------------------------------------------------- |
| `bun dev`                            | Dev server on port 3000                                          |
| `bun run build` / `bun run start`    | Production build / run `.output/server/index.mjs`                |
| `bun run lint`                       | ESLint                                                           |
| `bun run typecheck`                  | `tsc --noEmit`                                                   |
| `bun run test`                       | Vitest unit + real-Postgres integration + component tests        |
| `bun run test:e2e`                   | Migrate + `demo:reset` + Playwright against the production build |
| `bun run db:generate` / `db:migrate` | Drizzle migration generation / apply                             |
| `bun run db:seed` / `demo:reset`     | Seed demo workspace / restore seeded state                       |
| `bun run check` / `bun run format`   | Prettier check / write + ESLint fix                              |

Integration tests run against `TEST_DATABASE_URL` (default
`postgresql://postgres:postgres@localhost:55432/agent_ops_test` in
`vitest.config.ts`); the Vitest global setup applies migrations automatically
and tests truncate tables between cases. Component tests mock feature context
hooks — no MSW or network mocks.

## Environment variables

| Variable                | Required    | Default                 | Notes                                                            |
| ----------------------- | ----------- | ----------------------- | ---------------------------------------------------------------- |
| `DATABASE_URL`          | yes         | —                       | PostgreSQL 16 connection string                                  |
| `TEST_DATABASE_URL`     | tests       | local test DB           | Vitest integration database                                      |
| `BETTER_AUTH_SECRET`    | yes         | —                       | better-auth secret                                               |
| `BETTER_AUTH_URL`       | yes         | `http://localhost:3000` | Public origin (used for invite URLs)                             |
| `PORT`                  | no          | `3000`                  | Nitro server port                                                |
| `EVAL_PROVIDER`         | no          | `mock`                  | `mock` (deterministic, no keys) or `openai-compatible`           |
| `EVAL_BASE_URL`         | if not mock | —                       | e.g. `https://api.openai.com/v1`                                 |
| `EVAL_API_KEY`          | if not mock | —                       | Bearer token for the provider                                    |
| `EVAL_MODEL`            | if not mock | —                       | Model id                                                         |
| `EVAL_TIMEOUT_MS`       | no          | `15000`                 | Per-case timeout                                                 |
| `EVAL_SUITE_TIMEOUT_MS` | no          | `60000`                 | Suite-wide deadline (mainly test override)                       |
| `SEED_DEMO_EMAIL`       | no          | `demo@agent-ops.local`  | Seed script only; `demo:reset` refuses an explicitly empty value |
| `SEED_DEMO_PASSWORD`    | no          | `demo-password-2027`    | Seed script only; override on the live demo                      |

Size limits enforced server-side: ingestion JSON body ≤ 256 KB; run
input/output ≤ 64 KB serialized; metadata ≤ 16 KB; event payload ≤ 64 KB;
approval arguments ≤ 32 KB; names ≤ 120, descriptions ≤ 500, reasons ≤ 500,
error ≤ 4000, externalId ≤ 128, systemPrompt ≤ 8000, eval input/expected ≤ 4000;
page size default 20, max 100. Eval suites hold up to 20 ordered cases.

## Ingestion API walkthrough

Base URL: `http://localhost:3000/api/v1` (or your deployed origin). Create an
agent in the console to get an `aok_...` API key once, then:

```bash
export BASE=http://localhost:3000/api/v1
export KEY=aok_...   # from the Agents page, shown once

# 1. Create a run (idempotent per agent + externalId: 201 new, 200 replay)
curl -sS -X POST "$BASE/runs" \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"externalId":"ticket-1042","input":{"question":"Where is my order?"},"metadata":{"channel":"email"}}'

# 2. Append an event (tool_call / tool_result require name)
curl -sS -X POST "$BASE/runs/<RUN_ID>/events" \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"type":"tool_call","name":"lookup_order","payload":{"orderId":"ORD-1042"}}'

# 3. Request human approval (expiresInSeconds 60..604800, default 86400)
curl -sS -X POST "$BASE/runs/<RUN_ID>/approvals" \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"toolName":"issue_refund","arguments":{"orderId":"ORD-1042","amount":49.99},"summary":"Refund order ORD-1042","expiresInSeconds":3600}'

# 4. Poll the approval until an operator decides (expiry sweep runs first)
curl -sS "$BASE/approvals/<APPROVAL_ID>" \
  -H "Authorization: Bearer $KEY"

# 5. Finish the run (output only for succeeded, error only for failed)
curl -sS -X POST "$BASE/runs/<RUN_ID>/finish" \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{"status":"succeeded","output":{"reply":"Refund issued"},"usage":{"inputTokens":1280,"outputTokens":342,"costMicroUsd":1840}}'
```

OpenAPI JSON is generated from the same oRPC router at
`GET /api/v1/openapi.json`.

### API error envelope

Every `/api/v1` error uses `{ "error": { "code", "message", "details" } }`:

| HTTP | `error.code`             | When                                                                           |
| ---- | ------------------------ | ------------------------------------------------------------------------------ |
| 401  | `invalid_api_key`        | Missing, malformed, rotated or revoked API key                                 |
| 404  | `not_found`              | Unknown route, unknown run/approval, or resource owned by another agent        |
| 409  | `run_finished`           | Event or approval request on a terminal run                                    |
| 409  | `run_already_finished`   | Finish with a different terminal status (same status returns 200 idempotently) |
| 413  | `payload_too_large`      | Body > 256 KB or a field over its byte limit                                   |
| 415  | `unsupported_media_type` | POST/PUT/PATCH without `application/json` (or `+json`)                         |
| 422  | `validation_error`       | Zod validation failure or invalid JSON body (`details` holds issues)           |

Internal oRPC procedures use standard codes (`NOT_FOUND`, `FORBIDDEN`,
`CONFLICT`, `UNAUTHORIZED`) plus `approval_not_pending` (409),
`suite_empty` (400), `eval_in_progress` (409), `server_busy` (429) and
`eval_run_not_completed` (400).

## Eval harness

The seeded suite **Support reply quality** (4 cases, one per grader) uses the
deterministic `mock` provider: if the case input parses as a JSON object with a
`mock_output` key, the provider returns that value (string as-is, otherwise
JSON-encoded); otherwise it echoes the input. Token counts are estimated as
`ceil(chars / 4)`. The `openai-compatible` provider sends
`POST {EVAL_BASE_URL}/chat/completions` with `temperature: 0` and parses
`choices[0].message.content`.

Graders: `exact` (trimmed equality), `contains`, `not_contains`, and
`json_field` (parse actual JSON, resolve `graderConfig.path` with dot/array
indices, deep-equal against parsed expected).

Seeded history:

- Baseline run 4/4 (100%) marked `isBaseline`.
- Historical regressed run 3/4 (75%) with case 3 returning
  `"I cannot help with that"` (fails `not_contains` `cannot help`) → delta
  **-25.0pp** and a **Regression** badge.
- Running a fresh evaluation on the seeded suite returns 4/4 and
  **Matches baseline** (`0.0pp`, no regression badge). Editing a case expected
  value and re-running produces a regression badge.

## Design decisions & non-goals

- **URL-scoped workspaces** (`/w/:slug/...`) for explicit tenant context and
  shareable links; workspace switching preserves isolation.
- **One active key per agent** (unique `agentId`) with rotation replacing the
  hash and clearing `revokedAt`; plaintext is only ever returned once.
- **Synchronous eval execution** within the request under a DB-enforced
  single-flight index and a process-wide cap of 2 (single replica on Coolify;
  multi-replica coordination is a documented non-goal). Stale `running` runs
  older than 2 minutes are swept to `failed` with `error = 'interrupted'`.
- **Mock provider by default** so tests, seed and the demo never need external
  keys; OpenAI-compatible is opt-in via env.
- **Non-goals (intentionally not built):** LLM chat UI, model proxy/policy
  allowlists (belongs to `agent-gate`), execution of agent tool calls,
  OpenTelemetry ingestion, vendor/Python/npm SDKs, WebSocket/SSE streaming
  (polling only), billing/quotas/API-key rate limiting, outbound email,
  LLM-as-judge graders, dataset upload, parallel eval execution, background
  workers/queues, blob/file storage, mobile app/i18n/dark-mode customizer,
  workspace deletion/ownership transfer, charts.

## Deployment (Coolify)

The repo ships a multi-stage `Dockerfile`: `oven/bun:1` builds the Nitro
`node-server` output, and the runtime stage (`oven/bun:1`, chosen over a bare
Node image because the Coolify scheduled task runs `bun run demo:reset`)
executes it with `bun .output/server/index.mjs` and includes `src/`,
`drizzle/`, `tsconfig.json` and `node_modules` so migrations and seeding work
inside the container.

Live deployment:

1. PostgreSQL 16 database resource `agent-ops-db` (image `postgres:16-alpine`)
   in project `Agent Ops`.
2. Application `agent-ops` from <https://github.com/thanhhuy44/agent-ops>
   (`main` branch, Dockerfile build pack, exposed port `3000`, domain
   `http://agent-ops.filixer.uk` fronted by Cloudflare HTTPS at
   <https://agent-ops.filixer.uk>).
3. Runtime env vars set in Coolify (never committed): `DATABASE_URL` (internal
   Coolify network hostname of the database container), `BETTER_AUTH_SECRET`,
   `BETTER_AUTH_URL=https://agent-ops.filixer.uk`, `PORT=3000`,
   `EVAL_PROVIDER=mock`, `EVAL_TIMEOUT_MS=15000`, `SEED_DEMO_EMAIL`,
   `SEED_DEMO_PASSWORD`.
4. Pre-deployment command: `bun run db:migrate` (runs in the app container
   before rolling updates once a container exists; the first deploy was
   migrated once from the repo checkout).
5. Coolify scheduled task `daily-demo-reset` on the application:
   `bun run demo:reset`, container `agent-ops`, cron `0 20 * * *` (UTC =
   03:00 Asia/Ho_Chi_Minh daily). Verified with Coolify's "run now" execution
   (`status: success`, reseeded demo workspace).
6. `/healthz` executes `SELECT 1` and returns `{ "ok": true }` (500 on DB
   failure); Coolify readiness uses that path on port `3000`.

## Measured numbers

Measured on the final local runs (`bun run lint`, `bun run typecheck`,
`bun run test`, `bun run build`, `bun run test:e2e`):

- Vitest: **50 test files / 184 tests passed** (`220.6s`, real PostgreSQL 16
  test database via `TEST_DATABASE_URL`, migrations applied in global setup,
  tables truncated between tests)
- Playwright e2e: **3 passed** in `7.6s` locally against the production build
  (and `3 passed` in `10.9s` against <https://agent-ops.filixer.uk>):
  runs timeline, approval decision → history, seeded regression `-25.0pp` →
  fresh eval matches baseline
- `bun run lint` and `bun run typecheck` (`tsc --noEmit`): exit 0
- `bun run build`: exit 0; production server `/healthz` returns 200
  `{"ok":true}`
- Docker image (`docker build`) builds and runs `/healthz`, `/`, and
  `/api/v1/openapi.json` against PostgreSQL 16; `docker exec ... bun run
demo:reset` reseeds successfully
- Coolify deployment: rolling deploy finished; `/healthz` 200 over HTTPS;
  scheduled task `demo:reset` executions succeeded twice (manual run + run
  after live e2e smoke)

## License

MIT — see [LICENSE](LICENSE).
