# agent-ops — TASK.md

> **For agentic workers:** Read `AGENTS.md` (source of truth) and this file in order. One task = one deliverable + one Gate. Write the failing test first, implement, pass, run the Gate, then tick the task and record real evidence. Do not build Non-goals.

**Goal:** Ship a public, deployed multi-workspace operations console where AI agents report runs/tool calls, humans approve risky actions, and eval suites flag regressions against a baseline.

**Architecture:** TanStack Start thin routes + feature modules over oRPC procedures and Drizzle/Postgres; agents authenticate with SHA-256-hashed API keys at `/api/v1`; eval runs execute synchronously under DB-enforced single-flight.

**Tech Stack:** TanStack Start/Router/Query, React 19, TypeScript strict, oRPC, Drizzle ORM + PostgreSQL 16, better-auth, shadcn/ui (Base UI), Tailwind CSS v4, react-hook-form + zod, Vitest + Testing Library + Playwright, Bun.

**Spec:** `AGENTS.md` (archived copy: `docs/superpowers/specs/2026-12-24-agent-ops-design.md`).

**Global Constraints:** `bun`/`bunx` only · no Redis, no new runtime deps beyond template + `@playwright/test` dev · Postgres 16 · UUID PKs via `crypto.randomUUID()` · timestamptz UTC · body ≤256 KB, page size ≤100 · arrow functions only, explicit types, no `any` · every feature UI change has context-mocked tests · no `any` in tests/code · no fabricated metrics · no `.env*` commits · `/healthz` returns `{ ok: true }`.

**Review Focus (highest-risk inputs, each pinned to a task):**

- API key leaks or works after rotation → TASK-1.2/1.3: assert only hash+prefix stored and rotated key returns `401 invalid_api_key`.
- Cross-workspace ID tampering (run/approval/eval from another workspace) → TASK-0.3/1.3/1.5/2.3: assert `404 not_found`.
- Concurrent approval decisions and lazy expiry race → TASK-1.5: one `200`, one `409 approval_not_pending`; expiry audit written once.
- Eval determinism vs seeded regression badge → TASK-2.2/2.3/3.2: fresh seeded suite = 4/4 matches baseline; seeded historical run = 3/4 `-25.0pp` Regression; concurrent run = `409 eval_in_progress`.
- Demo drift (expired approvals, mutated evals) → TASK-3.1: `demo:reset` restores 2 pending approvals + baseline/regressed runs, touching only `SEED_DEMO_EMAIL`.

## Execution order — Priority (P0 UI sớm → P1 → P2 hoàn thiện)

> **Rule cho AI chạy auto:** làm theo **priority P0 → P1 → P2**, không theo số task tăng dần và không gắn mốc ngày. Ở **P0**, mỗi task chỉ cần **happy-path + test chạy được + UI thật thao tác được**; các error code đầy đủ, concurrency guard, retry/expiry, e2e và docs đầy đủ dồn sang **P2**. Không đánh dấu `[x]` cho yêu cầu thuộc P2; ghi `<!-- deferred to P2 -->` ngay dưới task nếu cần. P0 xong phải có link chạy demo được (seed + deploy), P1 xong mới là đầy đủ tính năng AI eval.

### P0 — Demo slice (priority cao nhất: có UI + demo account + live URL)

1. `0.1` foundation (chỉ cần healthz + CI tối thiểu + xoá todo; chưa cần Playwright config đầy đủ)
2. `0.2` schema workspace/members/invites/audit
3. `0.3` signup provisioning + `workspace.listMine/getBySlug/create` + role helper tối thiểu (chưa cần invite/remove/rename)
4. `0.4` **chỉ app shell + `/_authenicated/w/$workspaceSlug` layout + nav + workspace switcher** (members/audit/settings UI → P2)
5. `1.1` schema agents/keys/runs/events/approvals
6. `1.2` key crypto + `agent.create/list/get` + key shown once (rotate/revoke/audit → P2)
7. `1.3` key auth middleware + `POST /api/v1/runs` happy path (idempotency, 413/415/422, OpenAPI → P2)
8. `1.4` events + finish happy path (conflicts/idempotency/usage chi tiết → P2)
9. `1.5` approval request/poll + `approval.list/decide` happy path (expiry sweep + concurrency 409 → P2)
10. `1.6` Agents UI (create + key reveal; rotate/revoke → P2)
11. `1.7` Runs list + timeline detail UI (polling → P2)
12. `1.8` Approvals queue UI + overview cards (pending badge → P2)
13. `3.1` seed tối thiểu: demo user/workspace, 2 agents, 4 runs có events, 1 pending approval (eval seed → P1)
14. `3.3` **chỉ Dockerfile + README tối thiểu (pitch + demo login) + deploy Coolify** để có live URL (screenshots, measured numbers, full README → P2)

**P0 Gate:** `bun run lint && bun run test && bun run build` xanh · login demo được · xem run timeline · duyệt 1 approval · live URL chạy được.

### P1 — Tính năng trụ cột còn lại (eval regression)

`2.1` → `2.2` → `2.3` → `2.4` → `2.5` (eval suites/cases/run/detail/baseline) → bổ sung eval seed vào `3.1` (4 cases, baseline 4/4, historical 3/4 `-25.0pp`).

**P1 Gate:** chạy fresh eval ra 4/4 Matches baseline; sửa 1 expected rồi chạy lại ra Regression badge; single-flight 409 + demo:reset chạy được.

### P2 — Hoàn thiện theo spec đầy đủ

Bổ sung toàn bộ phần deferred ở P0: `0.3` invite mở rộng, `0.4` members/audit/settings UI, `1.2` rotate/revoke/audit, `1.3` OpenAPI + limits + error matrix, `1.4` conflict/idempotency, `1.5` expiry/concurrency, `1.6` rotate/revoke UI, `1.7` polling, `1.8` badge/overview eval card; sau đó `3.2` Playwright 3 flow + `3.3` README đầy đủ (screenshots, architecture, curl walkthrough, measured numbers) + full gate.

---

## Summary

| Phase | Theme                                  | Tasks   | Status |
| ----- | -------------------------------------- | ------- | ------ |
| 0     | Foundation, workspaces, shell          | 0.1–0.4 | 0/4    |
| 1     | Agents, ingestion API, runs, approvals | 1.1–1.8 | 0/8    |
| 2     | Evals                                  | 2.1–2.5 | 0/5    |
| 3     | Seed, e2e, deploy, README              | 3.1–3.3 | 0/3    |

Legend: `[ ]` todo, `[~]` in progress, `[x]` done (Gate passed + evidence recorded).

---

## Phase 0 — Foundation

### [x] TASK-0.1 — Project foundation, tooling, health check

- **Depends:** none · **Spec:** AGENTS.md §5, §14
- **Files:** Modify `package.json` (name `agent-ops`, add `typecheck`: `tsc --noEmit`, `test:e2e`: `playwright test`, `db:seed`: `bun src/db/seed.ts`, `demo:reset`: `bun src/db/demo-reset.ts`), `src/env.ts`, `.env.example`, `src/routes/index.tsx` (short product pitch). Create `.github/workflows/ci.yml` (postgres:16 service), `src/routes/healthz.ts`, `src/lib/health/__test__/health.test.ts`, `playwright.config.ts` (add `@playwright/test` dev dep). Delete `src/features/todo/`, `src/routes/_authenicated/todos/index.tsx`, `src/orpc/router/todo.ts`, `src/orpc/router/__test__/todo.test.ts`, `src/db/schema/todo.ts`; remove todo exports from `src/orpc/router/index.ts`, `src/db/schema/index.ts`, `src/db/schema/relations.ts`; delete `drizzle/*` and regenerate clean baseline migration.
- **Deliverable:** no demo todo; env validation for `EVAL_PROVIDER/EVAL_BASE_URL/EVAL_API_KEY/EVAL_MODEL/EVAL_TIMEOUT_MS` and `SEED_DEMO_*`; `/healthz` → 200 `{ ok: true }` after `SELECT 1` (500 on failure); CI = frozen install, lint, typecheck, test, build.
- **Steps:** [ ] write failing health test → [ ] run test (FAIL) → [ ] implement + cleanup + CI → [ ] run `bun run lint && bun run typecheck && bun run test && bun run build` (PASS) → [ ] commit `chore: foundation, healthz and CI`
- **Gate:** 4 commands above exit 0; `/healthz` returns `{ ok: true }` against local Postgres.
- **Evidence:** `bun run lint` exit 0; `bun run typecheck` exit 0; `bun run test` 5 files / 16 tests passed; `bun run build` exit 0; built server `GET /healthz` → 200 `{"ok":true}` against dockerized Postgres 16 (port 55432).

### [x] TASK-0.2 — Workspace, membership, invite, audit schema

- **Depends:** 0.1 · **Spec:** AGENTS.md §6
- **Files:** Create `src/db/schema/workspace.ts`, `workspace-member.ts`, `workspace-invite.ts`, `audit-log.ts`, `src/db/schema/__test__/enums.test.ts`; modify `src/db/schema/index.ts`, `relations.ts`; generate migration.
- **Deliverable:** `workspaces`, `workspace_members` (PK composite, role enum `owner|admin|member`), `workspace_invites` (`tokenHash` unique), `audit_logs` (action/target/actor/metadata); indexes per §6; migration applied.
- **Steps:** [ ] write failing enum/index test → [ ] FAIL → [ ] implement schema + migration → [ ] `bun run db:generate && bun run db:migrate && bun run test` PASS → [ ] commit `feat(db): workspace, membership, invites and audit tables`
- **Gate:** migration applies clean on fresh Postgres; all tests pass.
- **Evidence:** `bun run db:generate` → `drizzle/0001_soft_doctor_doom.sql`; `bun run db:migrate` applied cleanly to local Postgres 16; `\d workspace_members` verified composite PK + role enum + user index; schema unit tests 4/4 passed; full suite 33 tests passed.

### [x] TASK-0.3 — Workspace lifecycle, invites, roles, audit writer

- **Depends:** 0.2 · **Spec:** AGENTS.md §6, §8, §11
- **Files:** Create `src/lib/authz/workspace.ts`, `src/lib/invites/token.ts`, `src/lib/audit/write.ts`, `src/orpc/router/workspace.ts`, `src/orpc/router/member.ts`, `src/orpc/router/audit.ts`, tests under each module; register routers in `src/orpc/router/index.ts`; hook signup in `src/lib/auth/index.ts`.
- **Deliverable:** signup creates personal workspace + owner membership; `workspace.listMine/getBySlug/create/rename`, `member.list/remove` (last owner protected), `invite.create/list/revoke/accept` (raw token URL once, 7-day expiry, single-use, SHA-256 hash, audit), `audit.list`; role permission helper implementing §8 matrix; cross-workspace returns 404.
- **Steps:** [ ] write failing unit + integration tests (signup provisioning, invite accept/expiry/reuse, role matrix, cross-workspace 404) → [ ] FAIL → [ ] implement → [ ] tests PASS → [ ] commit `feat(workspace): lifecycle, invites, RBAC and audit`
- **Gate:** `bun run test` green including real-Postgres integration; audit rows written on invite/member/rename.
- **Evidence:** real-Postgres integration (`workspace.test.ts`, 8 tests) + unit (`roles-invite-token.test.ts`, 5 tests) green; full suite 33 passed; `bun run typecheck`/`bun run lint` exit 0. Signup provision, invite single-use/expiry/revoke 422, role matrix, cross-workspace 404, audit rows covered.

### [x] TASK-0.4 — App shell, workspace-scoped routes, members/audit UI

<!-- Shell delivered in P0; members/audit/settings/join completed in P2 -->

- **Depends:** 0.3 · **Spec:** AGENTS.md §8, §10
- **Files:** Create `src/routes/_authenicated/w/$workspaceSlug/route.tsx`, `index.tsx`, `members/index.tsx`, `audit/index.tsx`, `settings/index.tsx`, `src/routes/join/$token.tsx`; create feature modules `src/features/workspace/`, `src/features/member/`, `src/features/audit/` (context/components/modals/`__test__/`); modify `src/routes/_authenicated/route.tsx` if needed.
- **Deliverable:** URL-scoped workspace layout with switcher + nav + pending approval badge placeholder; `join/$token` accept flow; members table/remove/invite link copy/revoke; audit paginated table; workspace rename; context-mocked tests per feature pattern.
- **Steps:** [ ] write failing component tests → [ ] FAIL → [ ] implement routes + features → [ ] `bun run lint && bun run test && bun run typecheck` PASS → [ ] commit `feat(ui): workspace shell, members, invites and audit`
- **Gate:** all new feature `__test__/` files pass; no direct `useQuery`/`useMutation` in components/modals.
- **Evidence:** context-mocked shell tests (8) + P2 full features: members (`features/member`: header, members table with role-based remove, invites section/revoke, invite create/link-once/remove modals, 5 tests), audit (`features/audit`: filter debounce, table actor variants/system/metadata JSON/pagination, 3 tests), settings (`features/settings`: rename owner, member read-only, validation, read-only id/slug, 3 tests), join (`features/workspace`: loading/invalid/accept/pending, 4 tests) — all 32 tests across shell+these features pass; shell layout membership-validated loader (non-member → `/w`); tsc/lint clean.

---

## Phase 1 — Agents, ingestion API, runs, approvals

### [x] TASK-1.1 — Domain schema: agents, keys, runs, events, approvals

- **Depends:** 0.2 · **Spec:** AGENTS.md §6
- **Files:** Create `src/db/schema/agent.ts`, `agent-key.ts`, `run.ts`, `run-event.ts`, `approval.ts`; modify `src/db/schema/index.ts`, `relations.ts`; generate migration.
- **Deliverable:** tables and enums per §6 including partial unique indexes (`runs(agentId, externalId)` where externalId not null; `agent_keys.agentId` unique), `costMicroUsd` bigint number mode, indexes on workspace/status/time; migration applied.
- **Steps:** [ ] failing schema/index test → [ ] FAIL → [ ] implement + migration → [ ] `bun run db:generate && bun run db:migrate && bun run test` PASS → [ ] commit `feat(db): agents, keys, runs, events and approvals`
- **Gate:** fresh migration clean; partial indexes present in `\d` output.
- **Evidence:** migration `drizzle/0002_broad_fantastic_four.sql` applied; `\d runs` shows `runs_agent_external_id_unique` with `WHERE external_id IS NOT NULL`; `\d agent_keys` shows unique `agent_id` + `key_hash`; schema tests 3/3 passed.

### [x] TASK-1.2 — API key crypto + agents oRPC procedures

- **Depends:** 1.1 · **Spec:** AGENTS.md §6, §8
- **Files:** Create `src/lib/api-keys/keys.ts`, `src/lib/api-keys/__test__/keys.test.ts`, `src/orpc/router/agent.ts`, `src/orpc/router/__test__/agent.test.ts`; register `agentRouter`.
- **Deliverable:** `generateApiKey()` (`aok_` + 32 random bytes base64url, 47 chars, prefix first 12, SHA-256 hex), `verifyApiKey` with `timingSafeEqual`; `agent.list/get/create/update/delete/rotateKey/revokeKey`; plaintext key returned only on create/rotate + audit entries; role checks from §8; workspace isolation 404.
- **Steps:** [ ] failing crypto + integration tests → [ ] FAIL → [ ] implement → [ ] `bun run test` PASS → [ ] commit `feat(agents): key lifecycle and procedures`
- **Gate:** key hash never equals plaintext; rotated old key 401 in API key middleware test (task 1.3); audit rows verified.
- **Evidence:** unit keys 3/3 + agent integration 7/7 passed; DB asserts only prefix + sha256 hash stored, plaintext absent from list response, rotation replaces hash/clears revoke, audit rows for created/key_created/updated/key_rotated/key_revoked, member FORBIDDEN, cross-workspace NOT_FOUND.

### [x] TASK-1.3 — Ingestion API v1 foundation, key auth, POST /runs, OpenAPI

- **Depends:** 1.2 · **Spec:** AGENTS.md §5, §7
- **Files:** Create `src/lib/api-keys/middleware.ts`, `src/lib/api/errors.ts`, `src/lib/api/limits.ts`, `src/orpc/router/ingestion.ts`, `src/routes/api/v1.$.ts` (verify current oRPC OpenAPI wiring), `src/routes/api/v1/openapi.json.ts` if needed, `src/orpc/router/__test__/ingestion-runs.test.ts`.
- **Deliverable:** API-key bearer middleware (prefix lookup + timing-safe hash, `lastUsedAt`, `401 invalid_api_key`); `POST /api/v1/runs` with `externalId` idempotency (201 new / 200 existing), `input` any JSON, `metadata`, zod/size limits (413 `payload_too_large`, 415 `unsupported_media_type`, 422 `validation_error`), error envelope `{ error: { code, message, details } }`, OpenAPI JSON at `/api/v1/openapi.json`.
- **Steps:** [ ] failing integration tests (401, 413, 415, 422, idempotent externalId, audit) → [ ] FAIL → [ ] implement → [ ] PASS → [ ] commit `feat(ingestion): API key auth and run creation`
- **Gate:** all §7 error codes asserted; `/api/v1/openapi.json` contains run creation path.
- **Evidence:** `ingestion-runs.test.ts` 8/8 passed against real Postgres: 401 invalid_api_key (missing/malformed/revoked), lastUsedAt update, 201 run create, 200 externalId replay idempotent, per-agent externalId uniqueness, 422 validation_error with issues, 415 unsupported_media_type, 413 payload_too_large >256KB, OpenAPI JSON includes `/runs`; tsc/lint clean.

### [x] TASK-1.4 — Ingestion events and finish endpoints

- **Depends:** 1.3 · **Spec:** AGENTS.md §7
- **Files:** Modify `src/orpc/router/ingestion.ts`, `src/lib/api/limits.ts`; create `src/orpc/router/__test__/ingestion-events.test.ts`.
- **Deliverable:** `POST /api/v1/runs/{runId}/events` (`message|tool_call|tool_result|error`, `name` required for tool types, payload default `{}`, 409 `run_finished` on terminal run); `POST /api/v1/runs/{runId}/finish` (`succeeded|failed`, output/error exclusivity 422, usage `{inputTokens,outputTokens,costMicroUsd}`, idempotent same status 200, conflicting 409 `run_already_finished`); mismatched agent → 404.
- **Steps:** [ ] failing tests for event types, terminal conflicts, finish idempotency/usage → [ ] FAIL → [ ] implement → [ ] PASS → [ ] commit `feat(ingestion): events and run finish`
- **Gate:** every §7 status code covered; usage stored on run.
- **Evidence:** `ingestion-events.test.ts` 5/5 passed: all 4 event types + tool name requirement, payload default, 413 oversized payload, 404 mismatched/unknown, 409 run_finished, finish output/error exclusivity 422, usage stored, idempotent 200 same status, 409 run_already_finished. tsc/lint clean.

### [x] TASK-1.5 — Approval backend: ingest request, poll, UI procedures, expiry

- **Depends:** 1.4 · **Spec:** AGENTS.md §6, §7, §8
- **Files:** Create `src/lib/approvals/expiry.ts`, `src/orpc/router/approval.ts`, tests `src/orpc/router/__test__/ingestion-approvals.test.ts`, `src/lib/approvals/__test__/expiry.test.ts`; add approval endpoints to `src/orpc/router/ingestion.ts`.
- **Deliverable:** ingest `POST /api/v1/runs/{runId}/approvals` and `GET /api/v1/approvals/{approvalId}`; internal `approval.list/pendingCount/get/decide`; lazy expiry sweep + one audit row per transition; conditional `UPDATE ... WHERE status='pending'` so concurrent double-decide → second 409 `approval_not_pending`; `expiresInSeconds` 60–604800 default 86400.
- **Steps:** [ ] failing tests (expiry, concurrency, audit, ingest/poll isolation) → [ ] FAIL → [ ] implement → [ ] PASS → [ ] commit `feat(approvals): ingest, poll, decisions and expiry`
- **Gate:** two simultaneous decide calls produce exactly one 200 and one 409; expired approval not decidable.
- **Evidence:** `expiry.test.ts` (sweep once, audit once, active untouched) + `ingestion-approvals.test.ts` 5/5 passed: create/poll/expiry/isolation, pending oldest-first + history newest-first, decide audit + approval_not_pending, concurrent decide exactly one fulfilled + one rejection, expired-before-decide rejected + audit once. 6/6 tests, tsc/lint clean.

### [x] TASK-1.6 — Agents UI (one-time key, rotate, revoke)

- **Depends:** 1.2, 0.4 · **Spec:** AGENTS.md §8, §10
- **Files:** Create `src/routes/_authenicated/w/$workspaceSlug/agents/index.tsx`, `src/features/agent/` (context/components/modals/`__test__/`); update nav link.
- **Deliverable:** agents table + create/edit/delete modals, one-time API key reveal modal on create/rotate, rotate/revoke confirm actions, empty/loading/error states, URL search filters.
- **Steps:** [ ] failing component tests → [ ] FAIL → [ ] implement → [ ] `bun run lint && bun run test && bun run typecheck` PASS → [ ] commit `feat(ui): agent management and API key reveal`
- **Gate:** context-mocked tests cover key-once modal and actions; no direct data fetching in components.
- **Evidence:** `src/features/agent` context + header/filter/table/upsert/confirm/key-reveal modals; 5 test files / 18 tests passing (loading/error/empty/loaded, debounced URL search, create/edit validation, rotate/revoke/delete confirms, key-once copy); components consume only `useAgentContext`; tsc/lint clean.

### [x] TASK-1.7 — Runs list and timeline detail UI

- **Depends:** 1.4, 0.4 · **Spec:** AGENTS.md §8, §10
- **Files:** Create `src/routes/_authenicated/w/$workspaceSlug/runs/index.tsx`, `runs/$runId.tsx`, `src/features/run/` (context/components/`__test__/`); add `run.list/get` procedures in `src/orpc/router/run.ts`.
- **Deliverable:** URL search filters (`page/limit/status/agentId/q` debounced 500ms), runs table with status badge and usage/cost, run detail timeline with expandable tool_call/tool_result JSON, 3s polling while `running` that stops on terminal state.
- **Steps:** [ ] failing procedure + component tests → [ ] FAIL → [ ] implement → [ ] PASS → [ ] commit `feat(ui): runs list and timeline`
- **Gate:** polling stops when run terminal; tests cover loading/empty/error/loaded states.
- **Evidence:** `run.test.ts` 3/3 (filters/pagination/isolation, detail events+pending approvals ordered, stats); `src/features/run` 4 test files / 11 tests (loading/error/empty/loaded, debounced URL filter, detail timeline JSON, pending approvals); list polls 5s only while any row running, detail polls 3s while running (terminal → false); tsc/lint clean.

### [x] TASK-1.8 — Approvals queue UI + overview dashboard

- **Depends:** 1.5, 1.7 · **Spec:** AGENTS.md §10
- **Files:** Create `src/routes/_authenicated/w/$workspaceSlug/approvals/index.tsx`, `index.tsx` (overview), `src/features/approval/` (context/components/modals/`__test__/`); wire pending count badge in shell.
- **Deliverable:** pending/history tabs, approve/reject modal with optional reason (≤500), invalidations of approval list/count/run detail; overview cards (running runs, pending approvals, failed runs 24h, latest eval pass rate placeholder → real in 2.5) + recent runs table.
- **Steps:** [ ] failing component tests → [ ] FAIL → [ ] implement → [ ] PASS → [ ] commit `feat(ui): approvals queue and overview`
- **Gate:** badge count matches `approval.pendingCount`; decision updates history and invalidates queries.
- **Evidence:** approval history listing test + `src/features/approval` (tabs/table/decision modal: loading/error/empty/pending/history, reason ≤500 validation, invalidation of list/pendingCount/run.get/run.stats) + `src/features/overview` cards (running/pending/failed24h/latest eval placeholder, links) + recent runs; shell pending badge wired to `approval.pendingCount` (10s refresh) with nav badge test. 25 tests across approval/overview/shell passed; tsc/lint clean. Latest eval pass-rate is wired in TASK-2.5.

---

## Phase 2 — Evals

### [x] TASK-2.1 — Eval schema and partial unique indexes

- **Depends:** 0.2 · **Spec:** AGENTS.md §6
- **Files:** Create `src/db/schema/eval-suite.ts`, `eval-case.ts`, `eval-run.ts`, `eval-result.ts`; modify `src/db/schema/index.ts`, `relations.ts`; generate migration.
- **Deliverable:** tables per §6 including partial unique indexes `unique(suiteId) where isBaseline` and `unique(workspaceId) where status='running'`; enums `eval_grader`, `eval_run_status`, `eval_result_status`; migration applied.
- **Steps:** [ ] failing schema/index test → [ ] FAIL → [ ] implement + migration → [ ] PASS → [ ] commit `feat(db): eval suites, cases, runs and results`
- **Gate:** partial indexes verified on fresh Postgres; unique constraints asserted by integration test.
- **Evidence:** migration `drizzle/0003_flashy_luminals.sql` applied; `\d eval_runs` shows `eval_runs_suite_baseline_unique` (`WHERE is_baseline = true`) and `eval_runs_workspace_running_unique` (`WHERE status = 'running'`); eval schema tests 2/2 passed; tsc clean.

### [x] TASK-2.2 — Pure eval core: graders, providers, regression math

- **Depends:** 2.1 · **Spec:** AGENTS.md §9
- **Files:** Create `src/lib/eval/graders.ts`, `provider.ts`, `mock-provider.ts`, `openai-provider.ts`, `compare.ts`, `src/lib/eval/__test__/*.test.ts`.
- **Deliverable:** `gradeCase` for `exact|contains|not_contains|json_field` (dot path + deep equal, parse errors → fail with reason); `EvalProvider` interface + mock (`mock_output` JSON echo, token estimate `ceil(chars/4)`) + OpenAI-compatible `fetch` with `EVAL_TIMEOUT_MS`; `compareEvalRuns` deltaPp, `regression`, `improved`, baseline handling.
- **Steps:** [ ] failing unit tests for 4 graders, mock determinism, provider HTTP mock, regression math → [ ] FAIL → [ ] implement → [ ] PASS → [ ] commit `feat(eval): graders, providers and regression math`
- **Gate:** all graders incl. failure reasons tested; no network in tests.
- **Evidence:** `src/lib/eval/__test__` 3 files / 15 tests passed: exact/contains/not_contains/json_field (dot path + array index + deep equal + failure reasons), deterministic mock provider + ceil(chars/4), openai-compatible request/parse/missing-usage/error/timeout via injected fetch, regression math (`-25.0pp`, `+50.0pp`, `0.0pp`, no baseline, baseline, rounding); global fetch stubbed to forbid real network; tsc/lint clean.

### [x] TASK-2.3 — Eval oRPC procedures + single-flight execution

- **Depends:** 2.2 · **Spec:** AGENTS.md §6, §8, §9
- **Files:** Create `src/orpc/router/eval.ts`, `src/lib/eval/runner.ts`, `src/orpc/router/__test__/eval.test.ts`.
- **Deliverable:** suite `list/get/create/update/delete`, case `upsert/delete/reorder`, `run({suiteId})`, `runs.listBySuite`, `getRun`, `setBaseline` (transactional baseline swap + audit); stale `running` sweep (>2min → failed `interrupted`); workspace single-flight partial index → 409 `eval_in_progress`; process-wide max 2 → 429 `server_busy`; 400 `suite_empty`; sequential execution with per-case and 60s suite deadline (`suite_timeout`); completed run stores pass/fail counts, results and audit.
- **Steps:** [ ] failing integration tests (all errors, timeouts with small env caps, baseline swap, single-flight conflict, audit) → [ ] FAIL → [ ] implement → [ ] PASS → [ ] commit `feat(eval): procedures and run execution gate`
- **Gate:** 409/429/400 paths asserted; suite-wide abort leaves failed cases recorded.
- **Evidence:** `eval.test.ts` 7/7 passed against real Postgres: suite/case CRUD + role checks + 20-case cap + reorder/delete reindex + isolation; mock run 4/4 results stored; empty suite `suite_empty`; running row `eval_in_progress`; stale >2min swept to failed/interrupted; process-wide slot cap `server_busy` without row; transactional baseline swap + audit; provider timeout `provider_error:` failed cases; suite deadline marks all remaining `suite_timeout` on completed run. tsc/lint clean.

### [x] TASK-2.4 — Eval suites UI + case editor

- **Depends:** 2.3, 0.4 · **Spec:** AGENTS.md §10
- **Files:** Create `src/routes/_authenicated/w/$workspaceSlug/evals/index.tsx`, `evals/$suiteId.tsx`, `src/features/eval/` (context/components/modals/`__test__/`).
- **Deliverable:** suite list + create/edit/delete modals; suite detail with systemPrompt, case table + add/edit/delete + reorder + grader selection, "Run evaluation" button (spinner, disabled if no cases, handles 400/409/429), runs history with pass rate + delta + Regression/Improved badges.
- **Steps:** [ ] failing component tests → [ ] FAIL → [ ] implement → [ ] PASS → [ ] commit `feat(ui): eval suites and cases`
- **Gate:** context-mocked tests cover all UI states and error toasts.
- **Evidence:** `src/features/eval` context + header/table/upsert-suite/delete-suite + suite detail (prompt card, cases table with add/edit/delete/reorder, run button, runs history with pass rate/delta/Regression/Improved/Matches baseline badges) + upsert/delete case & edit suite modals; 3 test files / 16 tests passing (all states, validation incl. json_field path, reorder call, run button disabled/spinner); tsc/lint clean.

### [x] TASK-2.5 — Eval run detail UI + baseline action

- **Depends:** 2.4 · **Spec:** AGENTS.md §10
- **Files:** Create `src/routes/_authenicated/w/$workspaceSlug/eval-runs/$evalRunId.tsx`, `src/features/eval-run/` (context/components/`__test__/`); update overview card to show latest eval pass rate.
- **Deliverable:** per-case results table (input, expected, actual, status, reason, latency), regression alert banner with delta vs baseline, "Set as baseline" button, link back to suite.
- **Steps:** [ ] failing component tests → [ ] FAIL → [ ] implement → [ ] PASS → [ ] commit `feat(ui): eval run detail and baseline`
- **Gate:** regression banner shows `-25.0pp` on the seeded regressed run; baseline button triggers invalidation.
- **Evidence:** `src/features/eval-run` view tests: regression alert `-25.0pp`, pass rate 3/4, per-case input/expected/actual/status/reason/latency, Set as baseline mutation, Baseline disabled, Matches baseline 0.0pp, Improved +50.0pp, no baseline state, loading/error. Overview now queries `eval.latestPassRate` (procedure test added: 8/8 eval integration tests). tsc/lint clean.

---

## Phase 3 — Seed, e2e, deploy, README

### [x] TASK-3.1 — Seed and daily demo reset

- **Depends:** 2.5, 1.8 · **Spec:** AGENTS.md §11
- **Files:** Create `src/db/seed.ts`, `src/db/demo-reset.ts`; add `db:seed` / `demo:reset` scripts (done in 0.1); integration test `src/db/__test__/seed.test.ts`.
- **Deliverable:** idempotent seed per §11 (demo user/workspace, 2 agents + printed keys, 6 runs with events, 6 approvals across states, 4 deterministic eval cases, baseline 4/4 + regressed 3/4 `-25.0pp`, audit rows); `demo:reset` deletes only `SEED_DEMO_EMAIL` user + its workspaces (refuses empty env) then reseeds.
- **Steps:** [ ] failing idempotency/reset test → [ ] FAIL → [ ] implement → [ ] `bun run db:seed && bun run db:seed && bun run test` PASS → [ ] commit `feat(seed): demo data and reset script`
- **Gate:** seed twice creates no duplicates; reset restores 2 pending approvals and baseline/regressed runs; other users untouched.
- **Evidence:** `src/db/__test__/seed.test.ts` 3/3 passed: idempotent skip (no duplicate runs/agents/suites), 6 runs (3 succeeded/1 failed/2 running), 6 approvals (2 pending/2 approved/1 rejected/1 expired), 4 deterministic eval cases with all graders, baseline 4/4 + regressed 3/4 with case-3 actualOutput `I cannot help with that`, eval audit rows; reset restores state and leaves another user/workspace untouched; empty `SEED_DEMO_EMAIL` refused. CLI verified: `bun run db:seed` skips second time; `bun run demo:reset` restores 1 suite/4 cases/1 baseline/2 pending approvals on local Postgres.

### [x] TASK-3.2 — Playwright e2e for the 3 critical flows

- **Depends:** 3.1 · **Spec:** AGENTS.md §12, §13
- **Files:** Create `e2e/runs.spec.ts`, `e2e/approvals.spec.ts`, `e2e/evals.spec.ts`; extend `playwright.config.ts`; `test:e2e` script.
- **Deliverable:** (1) login → runs list → run detail tool-call JSON; (2) approvals → approve pending with reason → history shows decision; (3) evals → seeded suite history shows 3/4 `-25.0pp` Regression badge → fresh Run evaluation returns 4/4 "Matches baseline" without badge. Test DB migrated + seeded, reset per run.
- **Steps:** [ ] write e2e specs → [ ] run `bun run build && bun run test:e2e` (FAIL until wiring fixed) → [ ] fix → [ ] PASS → [ ] commit `test(e2e): runs, approvals and eval regression flows`
- **Gate:** all 3 specs pass against production build.
- **Evidence:** `bun run test:e2e` (migrate + demo:reset + playwright, production `.output` server on port 3100 with seeded DB): 3 passed (7.6s) — approvals approve-with-reason → history; evals seeded 3/4 `-25.0pp` Regression → fresh Run evaluation 4/4 `0.0pp` Matches baseline; runs login → list → detail tool-call JSON visible after expanding Payload JSON. Browsers installed for Playwright 1.66.1 chromium.

### [x] TASK-3.3 — Deployment artifacts, README, LICENSE, final gate

- **Depends:** 3.2 · **Spec:** AGENTS.md §14, §15
- **Files:** Create `Dockerfile`, `README.md`, `LICENSE` (MIT), `.env.example` complete; add CI e2e job if needed; publish repo name/description/topics via `gh repo edit` when remote exists.
- **Deliverable:** Dockerfile builds `.output/server/index.mjs`; Coolify notes (Postgres 16, `db:migrate`, daily `bun run demo:reset` scheduled task, `/healthz`); README with pitch, live URL, demo credentials, 2 screenshots, architecture diagram, `curl` ingestion walkthrough, env table, test commands, **measured numbers only**, design decisions + non-goals + API error codes.
- **Steps:** [ ] write docs/deploy files → [ ] run full gate `bun run lint && bun run typecheck && bun run test && bun run build && bun run test:e2e` → [ ] deploy on Coolify + manual smoke (login, approve, eval) → [ ] record measured numbers in README → [ ] commit `docs: README, Dockerfile, license and measured gate results`
- **Gate:** full gate exit 0; live URL reachable with demo login; README numbers match actual test output.
- **Evidence:** `Dockerfile` + `.dockerignore` verified with `docker build` and container `/healthz` 200 + `bun run demo:reset`; `LICENSE` MIT; README complete (pitch, live URL `https://agent-ops.filixer.uk`, demo login, 2 screenshots in `docs/screenshots/`, architecture diagram, curl walkthrough, env table, measured numbers, design decisions/non-goals, API error codes, Coolify deploy + schedule). GitHub repo `thanhhuy44/agent-ops` published with description/topics/homepage; CI workflow lint+typecheck+test+build and e2e job succeeded on pushed commits. Coolify: project Agent Ops, Postgres 16 database `agent-ops-db`, app `agent-ops` deployed from main; `/healthz` 200 HTTPS; scheduled task `daily-demo-reset` cron `0 20 * * *` UTC (03:00 Asia/Ho_Chi_Minh) `bun run demo:reset` executions 2/2 success. Final local gate: lint 0, typecheck 0, Vitest 50 files/184 tests passed (220.6s), build 0, e2e 3/3 passed locally (7.6s) and live URL (10.9s); demo reset after live smoke.
