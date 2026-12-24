# AGENTS.md — agent-ops

Agent Ops Console: a multi-workspace operations console for AI agents — run ingestion, human approval queue, cost/usage visibility, and eval regression gate.

## Authority & workflow

This file and `.opencode/rules/*.md` are the mandatory project instructions. Read the relevant rule before changing code. The archived design document lives at `docs/superpowers/specs/2026-12-24-agent-ops-design.md`; if it conflicts with this file, this file wins.

1. Execute `TASK.md` tasks **in order**. Do not skip ahead. Every task has a Gate; mark its checkbox `[x]` only after the Gate passes, and append the real command output summary under its **Evidence** line.
2. Write the failing test first, see it fail, implement, see it pass, run the task Gate, then commit (`git add ... && git commit -m "..."`). Never commit secrets, `.env*`, `node_modules`, `.output`, or generated junk.
3. **Do not build anything listed in the Non-goals section of the spec below.** If something is missing or ambiguous, stop and report the question; do not invent scope, extra pages, extra libraries, or "nice to have" features.
4. Use `bun` / `bunx` only. Do not add dependencies outside the ones allowed in this spec.
5. Assume internal library knowledge is outdated. Verify current official docs (Context7, web, package docs) before using an unfamiliar API; never guess signatures. Report verified vs unverified honestly.
6. Never fabricate test counts, benchmark numbers, or "measured" claims. Numbers in README/CV must come from actual runs you can reproduce.
7. Keep code idiomatic to the template: ES6 arrow functions only, explicit types, no `any`, infer from Zod/Drizzle schemas, no premature memoization, avoid `useState`/`useEffect` for derived or fetched data, filters/pagination in URL search params.

## Template conventions (mandatory; `.opencode/rules/*` remain authoritative)

The repo was created from `thanhhuy44/template-start`: TanStack Start + TanStack Router + TanStack Query, React 19, TypeScript strict, oRPC, Drizzle ORM + PostgreSQL, better-auth, shadcn/ui (Base UI, `base-nova`), Tailwind CSS v4, react-hook-form + zod, Vitest + Testing Library, Bun.

- **Commands**: `bun dev` (port 3000), `bun run test [path]`, `bun run lint`, `bun run format`, `bun run check`, `bun run build`, `bun run start`, `bun run db:generate`, `bun run db:migrate`, `bun run db:studio`, `bunx @better-auth/cli generate --config src/lib/auth/index.ts`, `bunx shadcn@latest add <component>`. Add a `typecheck` script (`tsc --noEmit`) and run it at task Gates.
- **Routing**: thin route files in `src/routes/` own routing, `validateSearch`, `loaderDeps`, loader prefetch via `context.queryClient` + `orpc.*.queryOptions(...)`, and page assembly. Never edit `src/routeTree.gen.ts` (use `bun run generate-routes`). Protected pages live under `src/routes/_authenicated/` (misspelling intentional). URL search params hold filters/search/pagination.
- **Feature modules**: mirror `src/features/todo/` originally: `index.tsx` page inside `ContextProvider`; `context/index.tsx` owns all queries/mutations/UI state (`action: null | "create" | "update" | "delete"`, `selected<Item>`); `components/*` and `modals/*` consume only `use<Feature>Context()` — never call `useQuery`/`useMutation` directly; unified upsert modal for create/edit; mutations toast, reset state, invalidate `orpc.<feature>.*.key()`; search input debounced 500ms, filter changes reset `page` to 1. (The template's `todo` demo is removed by TASK-0.1; keep the pattern.)
- **API (oRPC)**: procedures in `src/orpc/router/<feature>.ts`, registered in `src/orpc/router/index.ts`; validate with Zod; use `publicProcedure` / `protectedProcedure` from `src/orpc/procedure.ts`; list responses use `ListResponse<T>` from `src/types/index.d.ts`; client is `orpc` from `src/orpc/client.ts`.
- **Database & auth**: one table per file in `src/db/schema/`, re-exported from `src/db/schema/index.ts`; relations in `relations.ts`; infer `typeof table.$inferSelect` / `$inferInsert`; `src/db/index.ts` exposes the Drizzle `db`; migrations in `drizzle/`. better-auth: `src/lib/auth/index.ts` (Drizzle adapter, UUID ids, email/password, `tanstackStartCookies`), client `src/lib/auth/client.ts`, server functions `src/lib/auth/functions.ts`, catch-all route `src/routes/api/auth/$.ts`.
- **Env**: Bun loads `.env`/`.env.local`; `drizzle.config.ts` reads `.env.local` then `.env`. Extend `src/env.ts` for new server variables when a task says so; never expose non-`VITE_` vars to the client.
- **Testing**: every new/changed component or modal under `src/features/<name>/` MUST have/update tests in `src/features/<name>/__test__/` that mock the context hook: `vi.spyOn(ContextModule, "use<Feature>Context").mockReturnValue(...)` (no MSW/network mocks); cover loading, error, empty, loaded states and interactions with `@testing-library/user-event`. Pure domain tests live next to their module. Integration tests run against real Postgres (`TEST_DATABASE_URL`, default documented in `.env.example`) and truncate between tests.
- **Formatting/order**: Prettier (double quotes, 2 spaces, 80 width, sorted imports), ESLint TanStack config. Follow the component declaration order in `.opencode/rules/project-rules.md`.

## Non-negotiable quality bar

- Public-ready repo: MIT `LICENSE`, project `README.md` per task, GitHub description/topics (set via `gh repo edit` when published), CI workflow `.github/workflows/ci.yml` (install frozen lockfile, lint, typecheck, tests with Postgres service, build).
- Idempotent seed script and live demo account; `/healthz` endpoint; Dockerfile + Coolify deploy notes per task.
- Tests: pure units + real-Postgres integration + context-mocked component tests + Playwright e2e for the 3 critical flows in the spec. No network calls in tests (mock providers/fetch only).
- All API input validated with Zod; explicit limits and error codes from the spec; secrets/keys hashed and never logged; 404 (not 403) for cross-workspace resource access.
- IDs: uuid via `crypto.randomUUID()`; timestamps `timestamptz`; APIs use ISO 8601 UTC.
- Definition of done for the whole project: every TASK.md checkbox done with evidence, live build passes, README complete and honest, measured numbers only.

---

## 1. Intent

`agent-ops` is a multi-workspace operations console for AI agents. Agents authenticate with a workspace API key over HTTP to create runs, append events, request human approval for risky tool calls, and finish runs. Operators use the web app to watch run timelines, approve or reject pending actions, inspect tool-call payloads and costs, and run evaluation suites that flag regressions against a baseline.

**Why this project:** target role is Fullstack TypeScript + AI agent support. This is the hero project: it is the human control plane and record that complements `agent-gate` (the Python policy gateway). `agent-gate` enforces policy in the request path; `agent-ops` is where agents report what happened and humans approve actions.

**Success looks like:** a visitor opens the live URL, signs in with the demo account, sees seeded agent runs with tool calls and token/cost totals, approves a pending action, runs an eval suite and sees a regression badge against the baseline. README shows the ingestion `curl` plus screenshots; CI is green.

## 2. Goals (MVP)

- **G1 Workspace auth & isolation** — better-auth email/password. On signup, create a personal workspace and owner membership. Users can create additional workspaces and switch between them via URL-scoped routes. Owner/admin can create single-use invite links (7-day expiry); accepting joins the workspace with a role. Every query and mutation is scoped to the active workspace; resources from another workspace return 404.
- **G2 Agents & API keys** — create/edit/delete agents; exactly one active key per agent at a time. Plaintext key shown once at creation/rotation; stored as SHA-256 hash + display prefix; rotate invalidates the old key immediately; revoke makes auth fail; `lastUsedAt` updated on use.
- **G3 Ingestion API v1** — REST endpoints under `/api/v1` authenticated by agent API key: create run, append event, request approval, poll approval, finish run. Idempotent run creation via `externalId`. OpenAPI JSON published; README has curl examples.
- **G4 Run observability UI** — runs list with URL-encoded filters (status, agent, search by externalId) and pagination; run detail timeline of events; tool calls with expandable JSON input/output; usage (tokens, cost) summary; auto-refresh every 3s while the run is `running`, stop when terminal.
- **G5 Human approval queue** — pending approvals list + count badge; approve/reject with optional reason; reject requires no special rule (reason optional, max 500 chars); decisions record user + timestamp + audit log; pending approvals expire lazily after `expiresAt` (agent can set `expiresInSeconds`, 60–604800, default 86400).
- **G6 Audit log** — append-only entries for agent create/update/delete, key create/rotate/revoke, approval decisions/expiry, workspace rename, invite create/revoke/accept, member remove. Visible to workspace members at `/audit`.
- **G7 Eval suites & regression gate** — suites contain up to 20 ordered cases with 4 grader types; run evaluates each case against a provider (mock default deterministic; optional OpenAI-compatible); stores per-case output/latency/status; pass rate; compare to suite baseline; show delta in percentage points and a **Regression** badge when current pass rate < baseline; one baseline run per suite; run history table.
- **G8 Seed & demo** — idempotent `bun run db:seed` creates demo user, workspace, 2 agents, 6 runs with events, 6 approvals across states, 1 eval suite with 4 cases, a baseline run and a regressed run (pre-marked regression), and audit entries.
- **G9 Production readiness** — `/healthz`, Dockerfile + Coolify deploy (Postgres 16), migrations, seed, CI, responsive/accessible UI states.

## 3. Non-goals (MUST NOT build)

- No LLM chat UI, no model proxy/routing, no policy allowlists (belongs to `agent-gate`), no execution of agents/tool calls by this app.
- No OpenTelemetry/OTLP ingestion, no vendor SDKs, no Python SDK, no npm SDK package. README curl + fetch snippets only.
- No WebSocket/SSE live streaming; polling only.
- No billing, plans, quotas, usage-based pricing, or rate limiting per API key (document as known limitation).
- No outbound email (invites are copyable links; no password-reset email, no email verification).
- No LLM-as-judge grader, no dataset upload, no streaming eval output, no parallel eval execution.
- No background worker/queue in this project; eval runs execute synchronously within the request under a global cap.
- No file/blob storage, no binary artifacts; JSON payloads only with the size limits in §6.
- No mobile app, no i18n, no dark/light customizer beyond the template theme.
- No workspace deletion, ownership transfer, or nested roles beyond owner/admin/member.
- No charts in MVP (cards and tables only).

## 4. Approaches considered

1. **OTel-style trace collector + UI** — rejected: ingestion schema/OTLP complexity crowds out the agent-specific approval/eval story.
2. **TypeScript agent gateway/proxy** — rejected: duplicates `agent-gate`, scope explosion, not a fullstack product.
3. **Chosen: event ingestion API + ops console + approvals + eval regression gate** — directly demonstrates "AI agent support" with Postgres-backed state machines, RBAC, and a deterministic eval harness that is testable without API keys.

Other calls: workspaces via URL (`/w/:slug/...`) for explicit scoping; one key per agent for simpler rotation semantics; polling for run/approval refresh; synchronous eval with caps; mock provider default so demo/tests need no external key.

## 5. Stack, constraints, environment

Follow the Authority & workflow and Template conventions sections above, plus `.opencode/rules/*`. Postgres 16. No Redis. No new dependency beyond template + `@playwright/test` (dev). OpenAI-compatible eval calls use plain `fetch`.

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | — | Postgres 16 |
| `BETTER_AUTH_SECRET` | yes | — | better-auth |
| `BETTER_AUTH_URL` | yes | `http://localhost:3000` | public origin |
| `PORT` | no | `3000` | Nitro server |
| `EVAL_PROVIDER` | no | `mock` | `mock` or `openai-compatible` |
| `EVAL_BASE_URL` | if provider not mock | — | e.g. `https://api.openai.com/v1` |
| `EVAL_API_KEY` | if provider not mock | — | bearer token |
| `EVAL_MODEL` | if provider not mock | — | model id |
| `EVAL_TIMEOUT_MS` | no | `15000` | per-case timeout; suite total cap 60s |
| `SEED_DEMO_EMAIL` | no | `demo@agent-ops.local` | seed script only |
| `SEED_DEMO_PASSWORD` | no | `demo-password-2027` | seed script only; override on live demo or document as demo-only |

Size limits (enforced server-side, zod + byte checks):
- Ingestion JSON body max **256 KB** (`413 payload_too_large`); run `input`/`output` max 64 KB serialized; `metadata` max 16 KB; event `payload` max 64 KB; approval `arguments` max 32 KB; strings: names ≤ 120, descriptions ≤ 500, reasons ≤ 500, error ≤ 4000, externalId ≤ 128, systemPrompt ≤ 8000, eval input/expected ≤ 4000 each.
- Page size default 20, max 100.

## 6. Data model (Drizzle, Postgres 16)

All PKs `uuid` generated by `crypto.randomUUID()`; all timestamps `timestamptz`; enums are Postgres enums.

- better-auth tables unchanged: `user`, `session`, `account`, `verification`.
- `workspaces`: `id`, `name` text, `slug` text unique, `createdAt`.
- `workspace_members`: PK(`workspaceId` FK cascade, `userId` FK cascade), `role` enum `workspace_role` = `owner|admin|member`, `createdAt`. Index `userId`.
- `workspace_invites`: `id`, `workspaceId`, `tokenHash` text unique (SHA-256 of raw token), `role` (`admin|member`, default `member`), `createdBy` userId, `expiresAt`, `acceptedAt` null, `acceptedBy` userId null, `createdAt`.
- `agents`: `id`, `workspaceId`, `name` (unique per workspace), `description` null, `createdAt`, `updatedAt`.
- `agent_keys`: `id`, `agentId` unique FK cascade, `workspaceId`, `keyPrefix` (first 12 chars of key), `keyHash` unique (SHA-256 hex), `createdAt`, `lastUsedAt` null, `revokedAt` null.
- `runs`: `id`, `workspaceId`, `agentId`, `externalId` null, `status` enum `run_status` = `running|succeeded|failed`, `input` jsonb, `output` jsonb null, `error` text null, `metadata` jsonb default `{}`, `inputTokens` int null, `outputTokens` int null, `costMicroUsd` bigint (number mode) default 0, `startedAt` default now, `finishedAt` null. Partial unique index (`agentId`, `externalId`) where `externalId is not null`. Indexes: (`workspaceId`, `startedAt` desc), (`workspaceId`, `status`).
- `run_events`: `id`, `runId` FK cascade, `workspaceId`, `type` enum `run_event_type` = `message|tool_call|tool_result|error`, `name` text null (tool name, required by API for `tool_call`/`tool_result`), `payload` jsonb default `{}`, `createdAt` default now. Index (`runId`, `createdAt`), (`workspaceId`, `createdAt`). Order by (`createdAt`, `id`).
- `approvals`: `id`, `workspaceId`, `runId` FK cascade, `toolName` text, `arguments` jsonb default `{}`, `summary` text null, `status` enum `approval_status` = `pending|approved|rejected|expired`, `requestedAt` default now, `expiresAt`, `decidedAt` null, `decidedBy` userId null, `decisionReason` text null. Indexes (`workspaceId`, `status`, `requestedAt` desc), (`runId`), (`status`, `expiresAt`).
- `audit_logs`: `id`, `workspaceId`, `actorUserId` null, `actorAgentId` null, `action` text (e.g. `agent.created`, `agent.key_created`, `agent.key_rotated`, `agent.key_revoked`, `approval.approved`, `approval.rejected`, `approval.expired`, `invite.created`, `invite.revoked`, `invite.accepted`, `member.removed`, `workspace.renamed`, `eval.created`, `eval.run_completed`, `eval.baseline_set`), `targetType` text, `targetId` text null, `metadata` jsonb default `{}`, `createdAt` default now. Index (`workspaceId`, `createdAt` desc).
- `eval_suites`: `id`, `workspaceId`, `name` (unique per workspace), `description` null, `systemPrompt` text default `''`, `createdAt`, `updatedAt`.
- `eval_cases`: `id`, `suiteId` FK cascade, `name`, `input` text, `expected` text, `grader` enum `eval_grader` = `exact|contains|not_contains|json_field`, `graderConfig` jsonb default `{}`, `position` int, `createdAt`. Unique (`suiteId`, `position`) — reorder rewrites positions in a transaction.
- `eval_runs`: `id`, `workspaceId`, `suiteId` FK cascade, `provider` text, `model` text null, `systemPrompt` text, `status` enum `eval_run_status` = `running|completed|failed`, `passCount` int default 0, `failCount` int default 0, `total` int default 0, `isBaseline` bool default false, `error` text null, `startedAt`, `finishedAt` null. Partial unique index (`suiteId`) where `isBaseline = true`; **partial unique index (`workspaceId`) where `status = 'running'`** (enforces one in-flight eval per workspace).
- `eval_results`: `id`, `evalRunId` FK cascade, `caseId` uuid FK set null, `caseName`, `input`, `expected`, `grader`, `actualOutput` text null, `status` enum `eval_result_status` = `pass|fail`, `reason` text null, `latencyMs` int. Index (`evalRunId`).

### Invariants

- Workspace membership check happens in every protected procedure; mutations on resources by id re-check `workspaceId` and return 404 when mismatched (never 403 with existence leak).
- API keys: generate `aok_` + 32 random bytes base64url (43 chars, total 47). Store `keyPrefix = key.slice(0, 12)` and `keyHash = sha256hex(key)`. Ingress auth looks up by prefix, compares hashes with `crypto.timingSafeEqual`, rejects revoked (`401 invalid_api_key`), updates `lastUsedAt`.
- Approval decision: conditional `UPDATE ... SET status = $decision WHERE id = $id AND workspaceId = $ws AND status = 'pending' RETURNING *`; zero rows → `409 approval_not_pending`. Expiry sweep (`UPDATE approvals SET status='expired' WHERE workspaceId=$ws AND status='pending' AND expiresAt <= now()`) runs before listing, polling, and deciding, writing one audit row per expired approval (actor null) only when a row transitioned.
- Finishing a run that is already terminal: same status → 200 idempotent; different status → `409 run_already_finished`. Events/approval requests on a terminal run → `409 run_finished`.
- Eval run creation: 400 `suite_empty` if no cases; 409 `eval_in_progress` if a running eval exists for the workspace; 429 `server_busy` if the process-wide concurrency limit (2 eval runs) is reached; creates `eval_runs` row `running`, executes cases sequentially with per-case `EVAL_TIMEOUT_MS` and a suite-wide 60s deadline (remaining cases failed with reason `suite_timeout`), then marks `completed` (or `failed` only on internal error) and writes audit `eval.run_completed`. Baseline is never auto-set.

## 7. Ingestion API v1 contract

Implementation: oRPC procedures with an API-key middleware mounted under `/api/v1` (separate from cookie-session routes). OpenAPI JSON at `GET /api/v1/openapi.json` (generated from the same router). Only `Content-Type: application/json` (or `+json`) accepted, else `415 unsupported_media_type`. Error envelope everywhere:

```json
{ "error": { "code": "run_finished", "message": "Run is already finished", "details": null } }
```

Any `Authorization` missing/invalid → `401 { "error": { "code": "invalid_api_key", ... } }`.

1. `POST /api/v1/runs`
   - Body: `{ externalId?: string, input: unknown, metadata?: Record<string, unknown> }` (`input` required, may be any JSON value including string/object; defaults none).
   - If `(agentId, externalId)` exists: return `200` existing `{ id, status, startedAt, externalId }` (no duplicate event). Else insert `running` run, return `201` `{ id, status: "running", startedAt, externalId: externalId ?? null }`.
2. `POST /api/v1/runs/{runId}/events`
   - Run must belong to the authenticating agent and be `running`.
   - Body: `{ type: "message"|"tool_call"|"tool_result"|"error", name?: string, payload?: unknown }`.
   - `name` required and non-empty for `tool_call`/`tool_result`; ignored/optional otherwise. `payload` defaults `{}`.
   - Returns `201` `{ id, createdAt }`.
3. `POST /api/v1/runs/{runId}/approvals`
   - Run must belong to the authenticating agent and be `running`.
   - Body: `{ toolName: string, arguments: unknown, summary?: string, expiresInSeconds?: int 60..604800 }` (default 86400). Returns `201` `{ id, status: "pending", expiresAt }`.
4. `GET /api/v1/approvals/{approvalId}`
   - Approval's run must belong to the authenticating agent.
   - Applies expiry check first. Returns `200` `{ id, status, toolName, decisionReason, decidedAt, expiresAt }`.
5. `POST /api/v1/runs/{runId}/finish`
   - Run must belong to the authenticating agent.
   - Body: `{ status: "succeeded"|"failed", output?: unknown, error?: string, usage?: { inputTokens?: int>=0, outputTokens?: int>=0, costMicroUsd?: int>=0 } }`.
   - `201`/`200` → use `200` `{ id, status, finishedAt }`. Idempotent same-status as above; `error` allowed only when status `failed` (422 otherwise); `output` only when `succeeded` (422 otherwise).

Also `GET /api/v1/runs/{runId}`? Not required for MVP; agents poll approvals only. Skip.

Validation errors → `422 validation_error` with zod issues in `details`; unknown/mismatched run or approval → `404 not_found`; body too big → `413 payload_too_large`.

## 8. Internal API (oRPC, session)

Routers by feature: `workspace`, `member` (members/invites), `agent`, `run`, `approval`, `eval`, `audit`. All inputs zod-validated; lists accept `{ page=1, limit<=100, ...filters }` and return `ListResponse<T>` (`{ data, pagination: { page, limit, total } }`). Every protected procedure resolves session → active workspace by slug and asserts membership/role.

- `workspace`: `listMine`, `getBySlug`, `create({name})` (slug kebab + random suffix on collision), `rename` (owner/admin), `members` (list), `removeMember` (owner can remove admin/member; admin can remove member only; never remove last owner), `invite.create/list/revoke`, `invite.accept({token})` (requires session; validates hash, expiry, not accepted; inserts membership unless already member; writes audit). Invite creation returns raw token URL once: `${BETTER_AUTH_URL}/join/${token}`.
- `agent`: `list({search})`, `get`, `create({name, description?})` → creates agent + key and returns `{ agent, apiKey }` **once**; `update`, `delete` (cascade keys/runs), `rotateKey` → returns new `apiKey` once, `revokeKey`.
- `run`: `list({page, limit, status?, agentId?, search?})` (search matches `externalId` and `name`? only externalId; define: externalId ILIKE), `get({id})` returns run + events + pending approvals summary + agent name.
- `approval`: `list({page, limit, status?})` (default `pending`, ordered oldest-first for pending, newest-first otherwise), `pendingCount`, `get({id})`, `decide({id, decision: "approved"|"rejected", reason?})`.
- `eval`: suites `list`, `get`, `create`, `update`, `delete`; cases `upsert` (create/update), `delete`, `reorder`; `run({suiteId})` (errors: `400 suite_empty`, `409 eval_in_progress`, `429 server_busy`); runs `listBySuite`, `getRun`, `setBaseline({evalRunId})` (unsets prior baseline in same transaction).
- `audit`: `list({page, limit, action?})`.

Role matrix:

| Action | owner | admin | member |
| --- | --- | --- | --- |
| View runs/agents/approvals/evals/audit | ✓ | ✓ | ✓ |
| Approve/reject approvals, create/run evals, set baseline | ✓ | ✓ | ✓ |
| Create/edit/delete agents, rotate/revoke keys | ✓ | ✓ | — |
| Create/edit/delete eval suites & cases | ✓ | ✓ | — |
| Rename workspace, manage invites, revoke invites | ✓ | ✓ | — |
| Remove members | ✓ | member only | — |

## 9. Eval harness

Provider interface in `src/lib/eval/provider.ts`: `complete({ systemPrompt, input, signal }) → { text, inputTokens?, outputTokens?, latencyMs? }`; identity `{ provider, model }`.

- **Mock provider** (`EVAL_PROVIDER=mock`): deterministic. Parse `input` as JSON; if it is an object with a `mock_output` key, return `typeof mock_output === "string" ? mock_output : JSON.stringify(mock_output)`; otherwise return the input string unchanged. Token counts estimated as `ceil(chars/4)`; no network. This lets seed cases describe expected outputs without keys.
- **OpenAI-compatible** (`EVAL_PROVIDER=openai-compatible`): `POST ${EVAL_BASE_URL}/chat/completions` with `{ model: EVAL_MODEL, temperature: 0, messages: [{role:"system", content:systemPrompt},{role:"user",content:input}] }`, bearer `EVAL_API_KEY`, timeout via `AbortSignal`. Tolerate missing `usage`; parse `choices[0].message.content`; non-2xx or malformed → throw with status (result becomes fail, reason `provider_error: ...`, truncated 500 chars).

Graders (`src/lib/eval/graders.ts`, pure functions):
- `exact`: `actual.trim() === expected.trim()`.
- `contains`: `actual.includes(expected)`.
- `not_contains`: `!actual.includes(expected)`.
- `json_field`: `JSON.parse(actual)` must succeed; resolve dot path `graderConfig.path` (e.g. `"verdict"`, `"items.0.ok"`); compare deep-equal to `JSON.parse(expected)`. Missing path/parse error → fail with reason.

Comparison: suite baseline = `eval_runs` with `isBaseline=true`. For a completed non-baseline run: `deltaPp = round((passCount/total - basePass/baseTotal) * 100, 1)`; `regression = currentRate < baselineRate`; `improved = currentRate > baselineRate`. If no baseline or run is baseline → show "Baseline" / "No baseline set" (no badge).

### Execution control

- **Workspace single-flight**: before executing, `UPDATE eval_runs SET status='failed', error='interrupted', finishedAt=now() WHERE workspaceId=$ws AND status='running' AND startedAt < now() - interval '2 minutes'` (stale sweep), then insert the new `running` row; a unique-violation on the partial index (`workspaceId`) returns `409 eval_in_progress`.
- **Process-wide limit**: in-process counter of active eval executions, max 2 (single replica on Coolify; documented non-goal multi-replica coordination); when full return `429 server_busy` without creating a row.
- **Timeouts**: each provider call gets `EVAL_TIMEOUT_MS` (default 15000); the whole suite gets a 60,000 ms deadline with an `AbortController` — remaining unstarted cases are recorded `fail` with reason `suite_timeout` and the run finishes `completed`.
- **Provider errors** for a case mark that case `fail` with reason `provider_error: ...` (≤ 500 chars); they do not fail the whole run.

## 10. UI & routes

Public: `/` (short product pitch + sign in / live demo link; no fake marketing metrics), `/login`, `/register` (template auth features), `/join/$token` (auth required; if no session redirect to `/login`; shows workspace name + role and Accept button).

Authenticated shell under `/_authenicated/w/$workspaceSlug` with top nav (workspace switcher, runs, approvals with pending count, agents, evals, members, audit, settings) + user menu/logout. Route loader validates membership; missing workspace/not a member → not-found or redirect to user's first workspace.

- `index` — overview: cards for running runs, pending approvals, failed runs (24h), latest eval pass rate; recent runs table. Keep lightweight queries.
- `runs` — URL search: `page`, `limit`, `status`, `agentId`, `q` (externalId search, debounced 500ms); table with status badge, agent, externalId, started, duration, tokens/cost; polling 5s only if any listed row is running.
- `runs/$runId` — header + usage cards; timeline (events ordered; `tool_call`/`tool_result` show name + `<pre>` JSON, collapsed by default except first? keep expandable with details/summary-like component); pending approvals for this run with link to approvals; polling 3s while status `running` (refetch on window focus).
- `approvals` — tabs `pending` / `history`; pending rows with Approve / Reject actions opening modal with optional reason; on success invalidate list + `pendingCount` + run detail; expired/rejected/approved shown with actor + time. Optimistic-free; disable buttons while pending.
- `agents` — table + create/edit modal + delete confirm; create success opens "API key — copy now, shown once" modal; row actions rotate (confirm; key modal) and revoke/restore? Only rotate/revoke; revoked state shown and rotate re-enables.
- `evals` — suite cards/table + create/edit/delete modal; `evals/$suiteId` — suite detail: prompt display/edit, cases table with add/edit/delete + graders, reorder up/down, "Run evaluation" button (spinner while request in flight; disabled if no cases), runs history table with pass rate, delta vs baseline, badge; `eval-runs/$evalRunId` — results table per case (input, expected, actual, status, reason, latency), set-baseline button, regression alert banner.
- `members` — members table with roles + remove; invites section: create (role select), list pending with copy link (only available at creation; list shows role/expiry/creator), revoke.
- `audit` — paginated table: time, actor (user name or API/agent or system), action, target, metadata JSON expandable.
- `settings` — workspace rename (owner/admin) and read-only workspace id/slug.

All lists have loading skeletons, empty states with action, error toast, and pagination controls. Use shadcn components from the template; add only ones the template lacks via `bunx shadcn@latest add` after checking docs. Forms use react-hook-form + zod resolver; inputs accessible with labels and error text. Dates shown in local timezone with UTC title.

## 11. Seed data (`bun run db:seed`)

Idempotent: if workspace slug `demo` exists, exit with "already seeded". Otherwise:
- Verify demo user email with password from env (defaults above); workspace `Demo Workspace` (`demo`), owner membership.
- Agents: `support-agent`, `research-agent`; generate keys and print them once to stdout.
- 6 runs: 2 succeeded (one with 4 events incl. tool_call/tool_result, tokens/cost), 1 failed (error event + finish failed), 2 running with recent events, 1 succeeded with zero events. Spread timestamps over last 48h.
- Approvals: 2 pending (one `expiresAt` now+23h, one now+6h), 2 approved, 1 rejected, 1 expired; with reasons on decided ones.
- Eval suite `Support reply quality` (systemPrompt "You are a concise support agent.") with 4 cases demonstrating all graders; each input is JSON so the mock provider output is deterministic:
  - `exact`: input `{"mock_output":"Thanks, we're on it."}`; expected `Thanks, we're on it.` → pass.
  - `contains`: input `{"mock_output":"We can process a refund within 30 days of purchase."}`; expected `refund within 30 days` → pass.
  - `not_contains`: input `{"mock_output":"I can help with that request."}`; expected `cannot help` → pass.
  - `json_field`: path `verdict`; expected `true`; input `{"mock_output":"{\"verdict\":true}"}` → pass.
- Baseline run: 4/4 pass, `isBaseline=true`, provider `mock`, model `mock-1`, completed 2h ago. Seeded historical regressed run: 3/4 pass — case 3's stored `actualOutput` is `"I cannot help with that"` (fails `not_contains`), the other 3 pass — completed 30m ago → UI shows regression delta `-25.0pp`. A **fresh** "Run evaluation" on the seeded suite with mock provider produces 4/4, delta `0.0pp` ("Matches baseline", no regression badge); editing e.g. case 1's expected text then rerunning produces 3/4 and a regression badge.
- Audit entries for each seeded action (approval decisions, baseline set, eval run completed, key created).

### Demo reset

- Keep `db:seed` idempotent (skip if demo workspace exists). Add `bun run demo:reset`: deletes only the demo user (matched by `SEED_DEMO_EMAIL`) and its workspaces/memberships with cascades, then runs the seed. It must refuse to run if `SEED_DEMO_EMAIL` is empty; never touches other users/workspaces.
- Deployment: configure a Coolify scheduled task running `bun run demo:reset` daily (document actual schedule in README, e.g. 03:00 Asia/Ho_Chi_Minh). README states the live demo is shared and resets daily, so approvals/eval edits made by visitors are restored.

## 12. Acceptance criteria

- Auth/workspace: signup creates workspace + owner; invite link joins invited user once; expired/accepted/revoked token rejected with 422; cross-workspace resource access returns 404; last owner cannot be removed.
- Keys: creation/rotation returns plaintext once and stores only hash+prefix (unit + integration test); old key 401 after rotate; revoked 401; `lastUsedAt` changes after API call.
- Ingestion API: every endpoint happy path; `413` over limit; `422` invalid body/zod; `415` wrong content-type; `401` missing/invalid/revoked key; `externalId` replay returns 200 same run; events/approval/finish on terminal run 409; approval poll transitions; finish idempotent same status; mismatched agent/run → 404.
- Approvals: decision transitions only from pending; concurrent double-decide → one 200, one 409; lazy expiry marks expired and writes audit once; reject/approve reason stored.
- Evals: all 4 graders unit-tested incl. failures; mock provider deterministic; baseline unique per suite; regression math (`-25.0pp` etc.); empty suite 400; provider timeout marks case fail; setting baseline unsets previous; second concurrent eval in same workspace → 409 `eval_in_progress`; stale `running` run (>2 min) swept to failed before next run; process-wide limit 2 → 429 `server_busy`; suite-wide 60s deadline aborts and fails remaining cases with `suite_timeout`.
- UI/e2e (Playwright, seeded test DB): (1) login → runs list → open run → timeline shows tool call JSON; (2) approvals → approve pending with reason → history shows decision; (3) evals → open seeded suite → history shows the seeded 3/4 run with `-25.0pp` Regression badge → click "Run evaluation" → fresh run completes 4/4 with "Matches baseline" and no regression badge.
- Seed idempotent (second run no duplicates); `bun run demo:reset` restores seeded state (demo workspace only, other users untouched); `/healthz` 200; CI green: lint, tests (unit+integration with postgres service), build.
- README complete per shared checklist; live URL deployed on Coolify; demo credentials work; README states demo is shared and resets daily via Coolify scheduled task.

## 13. Test plan

- Pure units: key generation/hash/prefix, approval expiry/decision helpers, graders, eval regression math, role permission helpers, zod/limit helpers.
- Integration (real Postgres test DB): better-auth signup hook creating workspace, membership/invite procedures, API key middleware, ingestion endpoints, approval concurrency/expiry, eval run with mock provider, baseline uniqueness, audit writes.
- Component tests (template pattern, mocked feature context): runs filter form, approval decision modal, API-key-once modal, eval case upsert modal.
- Playwright: the 3 flows in §12 against a production build + migrated + seeded test database (reset DB per run).
- CI: `postgres:16` service; commands: `bun install --frozen-lockfile`, `bun run lint`, `bunx tsc --noEmit` (add `typecheck` script), `bun run test`, `bun run build`; e2e job or step after build.

## 14. Deployment & docs

- `Dockerfile` (multi-stage bun build → node runtime from `.output/server/index.mjs`) or Coolify Nixpacks if documented in plan; Postgres 16 resource; release command `bun run db:migrate`; optional one-time `bun run db:seed`. Env per §5. `/healthz` runs `SELECT 1` and returns `{ ok: true }` (500 on DB failure). Coolify scheduled task runs `bun run demo:reset` daily (document actual time in README).
- README: pitch, live URL, demo login, 2 screenshots (runs timeline + eval regression), architecture diagram (agent → `/api/v1` → Postgres → console), curl walkthrough (create run → event → approval → poll → finish), local setup, env table, test commands, measured numbers section (test counts only after measured), design decisions & non-goals, API error codes.

## 15. Open items left to the builder

- Exact shadcn components to add and file naming consistent with `.opencode/rules/feature-pattern.md`.
- How oRPC OpenAPI handler/middleware is wired for a second `/api/v1` surface with API-key auth (verify current oRPC docs).
- Dockerfile specifics vs Coolify Nixpacks.
- Any helper libraries already provided by the template; do not add new dependencies except Playwright.
