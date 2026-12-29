# Agent Ops UI Refresh — Design

- **Date:** 2026-12-29
- **Status:** Approved approach — refresh all existing screens in place.
- **Theme:** TweakCN "Claude +" (theme id `cmdght103000n04lh3e2ae93r`), applied globally with light/dark contrast adaptations.
- **Tooling:** shadcn/ui (`base-nova`, Base UI) + shadcn/studio registries/patterns + TweakCN MCP.
- **Scope boundary:** Documentation only in this change. No production files were edited. Implementation follows this design in a later task/plan.

## 1. Intent

Refresh the visual design of the existing Agent Ops Console end to end without changing what the application does. The result should feel like one deliberate product: a compact, legible operations console for workspace screens and a consistent public/auth surface for landing, sign-in, registration and invite acceptance.

The refresh keeps the existing `base-nova` / Base UI foundation, takes the TweakCN "Claude +" palette as the global theme, adopts compatible shadcn/studio registry configuration and shared patterns where they fit, retains Geist as the typeface, and fixes contrast problems in both themes. All existing routes, copy-dependent stable labels, actions, dialogs, URL state and flows must continue to work unchanged. No backend changes and no new dependencies.

## 2. Current state (verified 2026-12-29)

Grounding from the repository and MCPs:

- `components.json` uses `style: "base-nova"` (Base UI, Tailwind v4, neutral base, lucide icons, `@/` aliases) and has an empty `registries` map.
- `src/styles.css` imports Tailwind, `tw-animate-css`, `shadcn/tailwind.css` and `@fontsource-variable/geist`; it defines the default neutral light/dark tokens with `--radius: 0.625rem` and `--font-sans: "Geist Variable", sans-serif`. It has no shadcn/studio styles block.
- Existing shared UI primitives in `src/components/ui/` are `button`, `badge`, `card`, `form`, `input`, `label`, `select`, `sonner`, `table`, `textarea`; feature components use these plus plain elements.
- Existing screens are:
  - Public: `/` landing (`src/routes/index.tsx`), `/login` (`src/features/auth/login.tsx`), `/register` (`src/features/auth/register.tsx`).
  - Invite acceptance: `/join/$token` under `_authenicated` (`src/features/workspace/join.tsx`).
  - Workspace shell and pages under `/_authenicated/w/$workspaceSlug`: shell/nav/switcher (`src/features/shell`), overview (`src/features/overview`), runs list and detail (`src/features/run`), approvals (`src/features/approval`), agents (`src/features/agent`), evals list / suite detail / eval-run detail (`src/features/eval`, `src/features/eval-run`), members (`src/features/member`), audit (`src/features/audit`), settings (`src/features/settings`), plus `/w` redirect loading.
- Existing component and e2e tests depend on current accessible names, roles, dialog labels, `data-testid` values and text. `e2e/` covers login, runs/timeline tool-call JSON, approval with reason → history, and seeded eval regression → fresh matching baseline.
- shadcn/studio MCP `get_project_context` reports: framework `start`, package manager `bun`, style `base-nova` supported (`base` library), all six registries missing, studio styles `none`, free account, not ready; it returns setup instructions for registries and the `base-nova` styles block.
- TweakCN MCP `get_theme_detail` / `get_theme_code` for theme id `cmdght103000n04lh3e2ae93r` returns name **"Claude +"**, light/dark styles, registry URL `https://tweakcn.com/r/themes/cmdght103000n04lh3e2ae93r`, and install command `npx shadcn@latest add https://tweakcn.com/r/themes/cmdght103000n04lh3e2ae93r`. Its palette is warm off-white/charcoal (`#faf9f5` / `#262624`) with terracotta primary (`#c96442` light / `#d97757` dark), `--radius: 1rem`, and its own `font-sans: Outfit, sans-serif`.

## 3. Scope

### 3.1 In scope

Refresh all existing screens in place:

| Surface | Routes / files | Refresh focus |
| --- | --- | --- |
| Landing | `/` (`src/routes/index.tsx`) | Consistent public visual system; existing hero/three feature cards, copy and CTAs preserved. |
| Sign-in / registration | `/login`, `/register` (`src/features/auth`) | Shared auth card/form treatment, spacing, states, demo-login note, links. |
| Invite acceptance | `/join/$token` (`src/features/workspace/join.tsx`) | Consistent loading, invalid-invite, valid-invite card states. |
| Workspace shell | `/_authenicated/w/$workspaceSlug` (`src/features/shell`) | Compact sidebar/top bar, workspace switcher, nav active/hover/focus states, pending badge, mobile nav, user/sign-out area. |
| Overview | `/w/:slug` (`src/features/overview`) | Metric cards and recent-runs table in compact console treatment. |
| Runs | `/w/:slug/runs`, `/runs/$runId` (`src/features/run`) | Filters, table, status badges, usage cards, timeline, JSON details, pending approvals card. |
| Approvals | `/w/:slug/approvals` (`src/features/approval`) | Tabs, pending/history tables, decision modal, empty/loading/error states. |
| Agents | `/w/:slug/agents` (`src/features/agent`) | Filters, table, upsert/confirm/key-reveal modals, key display states. |
| Evals | `/w/:slug/evals`, `/evals/$suiteId`, `/eval-runs/$evalRunId` (`src/features/eval`, `src/features/eval-run`) | Suite cards/table, system prompt card, cases table/reorder, run button, runs history, regression/improved badges and alert banner, results table. |
| Members | `/w/:slug/members` (`src/features/member`) | Members table, invites section, invite/remove modals, copyable invite link. |
| Audit | `/w/:slug/audit` (`src/features/audit`) | Filter bar, table, expandable metadata JSON, pagination. |
| Settings | `/w/:slug/settings` (`src/features/settings`) | Workspace header and rename form in the shared form pattern. |
| Shared states | Across all features | Loading/skeletons, empty states, error states, toasts, tabs, pagination, status/regression badges, forms, dialogs, responsive behavior. |

### 3.2 Out of scope / non-goals

- No backend, API, oRPC, database, schema, auth behavior, seed/demo-reset changes.
- No new dependencies or package changes (`package.json` / `bun.lock` stay untouched). No new fonts; Outfit is not added.
- Do not switch away from `base-nova` / Base UI, do not change routing/framework conventions, do not rewrite route loaders/context providers.
- No new pages, features, charts, analytics, marketing claims/metrics, i18n, or theme customizer/toggle beyond the existing template dark mode.
- Do not replace whole pages with shadcn/studio page/block templates, and do not rewire forms, tables, queries, mutations or URL search state.
- Do not change existing user-facing copy, routes, URL search params, dialog labels, ARIA labels, roles, `data-testid`s or test expectations except incidental non-accessible wrapper markup.
- No README/screenshot/metadata updates unless separately requested.
- No locked/Pro shadcn/studio items; do not read or write `LICENSE_KEY` or `.env` files.

## 4. Approaches considered

1. **Wholesale full-page block replacement** (install shadcn/studio or similar full pages for landing, auth and console screens). **Rejected:** it would require rewiring existing forms, tables, context hooks, queries/mutations, URL search params and route loaders; it risks changing stable copy/labels and breaking component/e2e contracts; it also exceeds a visual refresh into a rebuild. Too much behavioral risk for the approved scope.
2. **Theme-only refresh** (apply TweakCN "Claude +" tokens and fix contrast, leave layout/components as-is). **Rejected as insufficient for the chosen scope:** it would not deliver the approved "Refresh all screens" result, could leave inconsistent public/auth surfaces and unaddressed shared pattern/density issues, and would not use shadcn/studio compatible patterns.
3. **Chosen — refresh all existing screens in place.** Keep `base-nova` and existing architecture; configure compatible shadcn/studio registries and base-nova style rules; apply TweakCN "Claude +" globally; retain Geist; adapt contrast and shared patterns; keep all routes/copy-dependent labels/actions/flows and backend untouched. This gives a coherent visual refresh with the smallest behavioral risk.

## 5. Design decisions

### 5.1 Global theme: TweakCN "Claude +"

- Apply the "Claude +" theme (`cmdght103000n04lh3e2ae93r`) globally in `src/styles.css` for both light (`:root`) and dark (`.dark`) tokens. Source of truth is the theme registry `https://tweakcn.com/r/themes/cmdght103000n04lh3e2ae93r` (via TweakCN MCP `get_theme_code` / `get_theme_detail`).
- Apply its semantic color tokens (background, foreground, card, popover, primary, secondary, muted, accent, destructive, border, input, ring, chart, sidebar), radius, shadow and tracking values as the global baseline. Preserve the theme's warm off-white/charcoal character and terracotta accent.
- If the shadcn CLI theme installer is used, inspect and edit the result: it must not add dependencies, must not overwrite the existing font setup with Outfit, and must keep the contrast adaptations below. Alternatively copy the `:root` / `.dark` token values from the theme registry directly into `src/styles.css`.

### 5.2 Retain Geist

- Keep `@import "@fontsource-variable/geist"` and `--font-sans: "Geist Variable", sans-serif`.
- Do **not** import/add Outfit (or any other font package) from the TweakCN theme. The theme's `font-sans: Outfit, sans-serif` is intentionally overridden; keep the existing font stack.
- Keep the existing mono stack/tokens only as already available; do not add a new font dependency for mono.

### 5.3 Contrast adaptation (light and dark)

TweakCN "Claude +" tokens were inspected from the MCP hex values. Contrast calculations on those values show pairs that need adaptation before the refresh ships; recompute against rendered colors in the final build and adjust tokens until the targets below pass:

- **Light primary:** `#c96442` against white is ~3.9:1, and against the light background `#faf9f5` is ~3.7:1 — below 4.5:1 for normal text. Primary buttons (`primary-foreground` on `primary`) and primary links (`text-primary` on light surfaces) both need a darker/closer-to-passing terracotta in light mode (preserving Claude's hue), or a verified foreground choice, so normal text reaches ≥4.5:1.
- **Dark destructive:** `#ef4444` on dark background `#262624` is ~4.03:1, on card `#2c2c2b` ~3.71:1, and white on `#ef4444` is ~3.76:1 — below 4.5:1. Adapt dark destructive text/fill and foreground pairing (e.g. a lighter red for destructive text on dark surfaces and/or an accessible solid destructive pairing) while keeping error/regression semantics clear.
- **Light destructive:** theme value `#141413` is near-black, the same family as foreground rather than a red error color. Provide a semantic, accessible light destructive red pair so error text, destructive buttons and failed/regression states remain distinguishable.
- **Input/control boundaries:** light `--input` `#b4b2a7` on `#faf9f5` is ~2.02:1 and dark `#52514a` on `#262624` is ~1.90:1 — below 3:1 for UI component boundaries. Strengthen input/control boundary and focus indicators in both themes to meet non-text contrast without abandoning the theme's palette.
- **Dark sidebar boundary:** theme `--sidebar-border` `#ebebeb` on dark sidebar `#1f1e1d` is ~13.96:1 (overly harsh compared with the dark surface hierarchy); soften it for visual consistency while keeping boundaries discernible.
- **Status and badge colors:** audit existing hard-coded emerald/blue/amber/red status/regression classes in both themes against card/background and tinted backgrounds. Follow shadcn/studio state rules where compatible: success green, warning amber, info blue with `bg-<color>-600/10 text-<color>-600 dark:bg-<color>-400/10 dark:text-<color>-400`; errors use `text-destructive`; no `text-success` or `bg-warning` tokens. Keep text labels (e.g. "Regression", "Matches baseline", "Failed") so meaning is not carried by color alone.

Accessibility targets for the refresh (to be measured on the final build):
- Normal-size text ≥ 4.5:1; large text ≥ 3:1.
- UI control boundaries and focus indicators ≥ 3:1 against adjacent colors.
- Visible focus states remain on all interactive controls; decorative icons stay `aria-hidden`; icon-only buttons keep accessible names.
- No horizontal page overflow at 390px; tables may scroll inside their own container.

### 5.4 shadcn/studio configuration and compatible patterns

The project keeps `components.json` `style: "base-nova"`. Configure the six free shadcn/studio registries and the `base-nova` styles block using the MCP setup output (`get_project_context` / `get_setup_instructions`):

- Add registries with the project runner (fallback: merge the `registries` map into `components.json`):
  ```bash
  bunx --bun shadcn@latest registry add @shadcn-studio=https://shadcnstudio.com/r/{style}/{name}.json @ss-components=https://shadcnstudio.com/r/components/{style}/{name}.json @ss-blocks=https://shadcnstudio.com/r/blocks/{style}/{name}.json @ss-pages=https://shadcnstudio.com/r/pages/{style}/{name}.json @ss-illustrations=https://shadcnstudio.com/r/illustrations/{name}.json @ss-themes=https://shadcnstudio.com/r/themes/{name}.json
  ```
- Append the exact `/* shadcn/studio styles (base-nova) ... */` block from `get_setup_instructions` to the end of `src/styles.css` (outside any layer). It adds `.input-default/.input-lg/.input-sm/.input-size-lg`, button padding rules and pointer cursor rules for base-nova. The exact block returned by the MCP on 2026-12-29 is recorded in Appendix A.
- Use the free account setup only: no license key, no Pro/locked items, no `.env` changes, no new packages. If an item requires a dependency not already installed, skip it or adapt the visual pattern with existing primitives.
- Find items through the shadcn/studio MCP with the exact `base-nova` style (`search_items`, `list_components`, `list_blocks`). Use returned item names/commands; none of the choices are fixed in this spec.

Adaptation rules:
- Use shadcn/studio items as **patterns and components**, not full-page replacements. Adapt structure/classes into existing feature components while preserving data wiring, forms, event handlers, labels, roles and test IDs.
- Follow shadcn/studio conventions: don't restyle installed primitives with `h-*`, `px-*`, `rounded-*`, `shadow-*`; use `size` and `variant`. Use shadcn/studio's state color recipes; keep theme tokens for surfaces/text.
- Use the shadcn/studio house section rhythm for public marketing sections only where appropriate (`max-w-7xl` container with responsive padding, generous section vertical spacing). Keep the authenticated console compact as described below.
- If a free item cannot be installed without changing dependencies or rewriting flow wiring, treat its pattern as reference and adapt existing components; do not add dependencies.

### 5.5 Shared patterns

Adapt compatible existing/shared patterns consistently instead of inventing a separate design per screen:

- **Public/auth surfaces:** landing, login, register and invite acceptance share the same background/card/foreground tokens, Geist typography, border/radius/shadow treatment, brand mark/wordmark (`Agent Ops`), and spacing. Keep auth cards centered with clear header/description/form/footer rhythm; keep the demo credential note and sign-in/sign-up cross-links. Landing keeps its honest product pitch and three feature cards, with consistent responsive grid.
- **Console shell:** compact sidebar and top bar, workspace switcher, nav item active/hover/focus states, pending-approvals count badge, user identity and sign-out. Mobile keeps the existing horizontal scrollable nav and compact header; no overflow at 390px.
- **Page headers and toolbars:** consistent title/description/action layout; filters/search/select/reset controls align and wrap at narrow widths. Preserve debounced search and URL search param behavior.
- **Tables/lists/detail views:** compact row density, consistent header/cell alignment, badges, pagination, horizontal scrolling contained in wrappers at 390px; metric cards, timeline disclosures and JSON `<pre>` panels remain readable in both themes.
- **Dialogs/modals/forms:** shared dialog header/content/footer spacing, visible labels, nearby error text, disabled/pending states. Keep existing `role="dialog"`, `aria-label` values and field labels.
- **Loading/empty/error states:** consistent card/table placeholders and actionable empty states; preserve existing copy asserted by tests.

### 5.6 Compact console, consistent public/auth

- The authenticated console should be denser than the public pages but keep legible line-height, touch-friendly controls and readable table rows. Reduce wasted vertical gaps in list/detail pages, align action buttons with page headers, and use consistent section spacing across features.
- Public and auth screens get a more generous, consistent frame (shared container widths, spacing, card elevation, typography scale) so landing → login → register → invite feels like one product.
- The refreshed visual treatment must not introduce layout shift or overflow at 390px; test both 390px and desktop widths in both themes.

### 5.7 Preservation contract (routes, copy, actions, flows)

Do not change the following:

- All route paths and route nesting (`/`, `/login`, `/register`, `/_authenicated/join/$token`, `/_authenicated/w`, `/_authenicated/w/$workspaceSlug` and all workspace child routes).
- URL search params and pagination/tabs/filter behavior (e.g. runs/agents/evals/approvals/audit search params, approvals `tab=history`, eval run pagination).
- Existing user-facing copy and accessible names used by tests and flows. Examples that must stay exact:
  - Landing: "Agent Ops Console", "The human control plane for AI agents", feature titles/descriptions, "Sign in", "Open live demo".
  - Auth/invite: "Sign In", "Sign up", "Create an account", "Sign Up", "Accept invite", "Joining...", "Checking invite...", "Invite unavailable", "Join {workspace}", demo login note `demo@agent-ops.local / demo-password-2027`.
  - Shell/nav: "Agent Ops", "Overview", "Runs", "Approvals", "Agents", "Evals", "Members", "Audit", "Settings", "Sign out", pending-count aria-label.
  - Runs: "Runs", run external ID link/heading (`seed-ticket-1042`), tool name `lookup_order`, timeline `<summary>` "Payload JSON", `data-testid="event-tool_call"`.
  - Approvals: heading "Approvals", "Approve"/"Reject", dialog aria-labels "Approve tool call"/"Reject tool call", reason label matching `/reason/i`, tab "History", text "Approved".
  - Evals: "Support reply quality", "Run evaluation", "Running...", "Runs history", pass-rate strings `3/4 (75%)` and `4/4 (100%)`, delta `-25.0pp` / `0.0pp`, "Regression", "Matches baseline", "Set as baseline", "Baseline", "3/4", "75% passed".
  - Preserve dialog aria-labels, `data-testid="revealed-api-key"`, `data-testid="invite-url"`, `data-testid="event-tool_call"`, `role="alert"` regression banner, tabs/tablist roles, and all action labels asserted in unit tests.
- If a visual wrapper is added, it must not alter or hide accessible names/roles or remove the elements tests click.

## 6. Constraints and invariants

- `base-nova` / Base UI remains the component base; do not migrate to Radix or another style.
- No new dependencies: `package.json` and `bun.lock` must remain unchanged. Only edit CSS, `components.json` registries, UI/component files and their tests as needed.
- No backend changes. Do not touch database schema/migrations, oRPC procedures, auth flows, seed/demo-reset scripts or `TASK.md`.
- Keep existing component/module conventions (feature context hooks, thin routes, tests under `src/features/<name>/__test__/`, component declaration order, ES6 arrow functions, explicit types).
- Theme verification covers light and dark. Existing app exposes `.dark` class styles; verify by toggling `.dark` on `<html>` in the browser. Do not add a theme picker/customizer (original non-goal).
- All measured contrast results and verification outputs must come from actual runs; never fabricate numbers.

## 7. Verification and acceptance

### 7.1 Automated gates

Run on the final tree after all edits:

- `bun run lint`
- `bun run check` (Prettier check)
- `bun run typecheck`
- `bun run test`
- `bun run build`
- Existing Playwright flows via `bun run test:e2e` (requires test database/migrations; runs `db:migrate`, `demo:reset`, then Playwright against the built server on port 3100)
- Verify `git diff -- package.json bun.lock` is empty and no backend files changed.

### 7.2 Final-build visual/behavior matrix

Verify against the final production build (not only dev server) after all edits are complete:

- **Viewports:** 390px mobile and desktop (e.g. 1440×900).
- **Themes:** both light and `.dark` in the browser.
- **Screens:** landing, login, register, invite acceptance (including loading/invalid/valid states where reachable), workspace shell/nav/mobile nav, overview, runs list/detail, approvals pending/history, agents (including key reveal modal if reachable in a test flow), evals list/suite detail/eval-run detail, members, audit, settings, and representative modals/empty/error states.
- Check: no page-level horizontal overflow at 390px; tables scroll within containers; nav/filters/modals usable; focus rings visible; text/button/badge/input contrast meets §5.3; both themes render consistently; no broken icons/alignment.

### 7.3 Critical flows (existing behavior must still work)

Against the final build, using existing labels/actions:

1. **Login → runs → run detail → timeline JSON:** demo login lands on `/w/demo`, runs list opens seeded run, `seed-ticket-1042` detail shows `lookup_order`, expanding "Payload JSON" reveals tool call JSON with `"orderId": "ORD-1042"`.
2. **Approvals:** pending approval → "Approve" opens "Approve tool call" dialog → reason fill → approve → History tab shows reason "Approved during e2e" and "Approved".
3. **Evaluation regression gate:** seeded suite shows `-25.0pp` and "Regression" badge with `3/4 (75%)`; clicking "Run evaluation" shows "Running..." then refreshes to `4/4 (100%)`, `0.0pp`, "Matches baseline", without a new "Regression" entry; the seeded regressed run remains visible.
4. **Auth/invite smoke:** login flow works with demo credentials; register/join routes render consistently and still redirect/behave as before.

### 7.4 Acceptance checklist

- [ ] `components.json` contains the six free shadcn/studio registries; `src/styles.css` contains the exact `base-nova` shadcn/studio styles block; style remains `base-nova`.
- [ ] TweakCN "Claude +" light/dark tokens applied globally; Geist retained; no Outfit/new font dependency; no `package.json`/`bun.lock` changes.
- [ ] Contrast adaptations documented/measured for both themes; normal text ≥ 4.5:1, large ≥ 3:1, control boundaries/focus ≥ 3:1; status/error/regression states readable and not color-only.
- [ ] All listed screens refreshed in place with consistent public/auth surfaces and compact workspace console.
- [ ] 390px and desktop, light and dark verified on final build: no page overflow, usable nav/filters/modals, visible focus.
- [ ] All routes, URL state, copy-dependent labels, actions, dialog labels, roles and test IDs preserved; existing unit/integration/e2e tests pass.
- [ ] No backend changes, no new dependencies, no out-of-scope pages/features.

## 8. Left to the builder

- Choose the specific free shadcn/studio components/blocks/patterns to adapt after MCP search with `style: "base-nova"`; do not install locked/Pro items or items requiring new dependencies.
- Decide exact corrected token values for light/dark contrast, preserving the Claude + palette character and documenting the measured results.
- Decide whether shared visual wrappers live in existing shared components or feature components, without changing feature context/query/mutation architecture or route structure.
- Verify any edge-state copy/spacing not exercised by automated tests manually on the final build.

## Appendix A — shadcn/studio `base-nova` styles block

Append this exact block at the end of `src/styles.css` (as returned by shadcn/studio `get_project_context` / `get_setup_instructions` on 2026-12-29; do not edit inside it):

```css
/* shadcn/studio styles (base-nova): https://shadcnstudio.com/docs/getting-started/how-to-use-shadcn-cli */
/* Input, Select and Input OTP sizes */
.input-default {
  @apply h-8;
}
.input-lg {
  @apply h-9;
}
.input-sm {
  @apply h-7;
}
.input-size-lg {
  @apply size-9;
}

/* Button padding */
[data-slot="button"].h-9:not(.px-6),
button[data-slot="button"].h-9:not(.px-6),
[data-slot="dropdown-menu-trigger"].h-9:not(.px-6),
[data-slot="dialog-trigger"].h-9:not(.px-6),
[data-slot="dialog-close"].h-9:not(.px-6),
[data-slot="popover-trigger"].h-9:not(.px-6),
a[data-slot="button"].h-9:not(.px-6) {
  @apply px-4;
}

[data-slot="button"].h-8:not(.px-6),
button[data-slot="button"].h-8:not(.px-6),
[data-slot="dropdown-menu-trigger"].h-8:not(.px-6),
[data-slot="dialog-trigger"].h-8:not(.px-6),
[data-slot="dialog-close"].h-8:not(.px-6),
[data-slot="popover-trigger"].h-8:not(.px-6),
a[data-slot="button"].h-8:not(.px-6) {
  @apply px-3;
}

/* Cursor */
@layer base {
  /* For native button elements and elements with role="button", e.g., button, checkbox, radio, switch etc. */
  button:not(:disabled),
  [role='checkbox']:not(:disabled),
  [role='radio']:not(:disabled),
  [role='switch']:not(:disabled),
  [role='button']:not(:disabled) {
    cursor: pointer;
  }

  /* For labels associated with form controls */
  label[for],
  label:has([role='checkbox']):not(:disabled),
  label:has([role='radio']):not(:disabled),
  label:has([role='switch']):not(:disabled) {
    cursor: pointer;
  }

  /* For slider component */
  [role='slider']:not([data-disabled]),
  [data-slot='slider-track']:not([data-disabled]),
  [data-slot='slider-thumb']:not([data-disabled]) {
    cursor: pointer;
  }

  /* For components with menuitems, e.g., dropdown, context menu, etc. */
  [role='menuitem']:not(:disabled),
  [role='menuitemcheckbox']:not(:disabled),
  [role='menuitemradio']:not(:disabled) {
    cursor: pointer !important;
  }

  /* For components with options, e.g., combobox, command, select etc. */
  [role='option']:not(:disabled),
  select[data-slot='native-select']:not(:disabled) {
    cursor: pointer !important;
  }

  /* For number input spin buttons */
  input[type='number']::-webkit-inner-spin-button,
  input[type='number']::-webkit-outer-spin-button {
    cursor: pointer;
  }
}
/* end of shadcn/studio styles */
```

## Appendix B — Sources verified

- Repository: `components.json`, `src/styles.css`, `src/routes/`, `src/features/`, `e2e/`, `playwright.config.ts`, `AGENTS.md`, `.opencode/rules/*` (read 2026-12-29).
- shadcn/studio MCP `get_project_context` / `get_setup_instructions` / `get_agent_skill` (2026-12-29): `base-nova` supported; six missing free registries; base-nova styles block and setup command captured above.
- TweakCN MCP `get_theme_detail` / `get_theme_code` for `cmdght103000n04lh3e2ae93r` (2026-12-29): "Claude +", palette, radius, font values, registry URL. Contrast ratios in §5.3 computed from those returned hex values.
