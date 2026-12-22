# Architecture

The design story behind the modular feature system: how control flows through the registry, where configuration comes from, and the decisions that shaped both. Imperative rules live in `AGENTS.md`, terms in `CONTEXT.md`; this file explains how the parts fit together and records decisions with their dates.

## Feature lifecycle

Features are modules in `src/features/` registered through `registerAllFeatures()` (a glob over the feature directories). The registry owns the execution lifecycle (`onInit` → `onEnable` → `onDisable` / `onConfigChange`; the authoritative contract is in AGENTS.md → Feature Contract) and listens for navigation changes to re-run the features the new page needs.

Two entry points drive enablement (terms: CONTEXT.md → Enablement entry points):

- **Cold load:** `registry.enableRegisteredForCurrentPage()` turns on the page-matching features that are not enabled yet, running the priority placement batch before their lifecycle.
- **SPA navigation:** `runNavigationPipeline` reseeds config, diffs the current page and config against what is applied, and builds a per-feature work list.

There is deliberately no `enableAll` sweep: enablement is always scoped to the current page plus each feature's own state, which is what keeps features independently toggleable and idempotent under repeated navigation.

## Config store

`src/ui/configProvider.ts` is the single in-page owner of extension configuration and its only writer (rules: AGENTS.md → Config Delivery):

- **Writes:** bootstrap and navigation call `seed` / `reseedForNavigation`; storage broadcasts and orchestrator config changes go through `applyFeatureConfig`. A second writer would race these paths and desync the per-feature cache, which is why `featureConfigManager` is store-internal.
- **Reads:** lifecycle callbacks receive config directly; event handlers and cross-feature reads use `configProvider.getConfigOr`; core features outside the registry read their slices (`getOnScreenDisplayConfig()` and friends).
- **Observation:** `configProvider.subscribe(fn)` reports each write and returns an unsubscribe function, so observers like the feature-menu rebind once instead of hand-serializing a write plus its follow-up.

## Seams

Seams isolate the runtime pieces every feature depends on (terms: CONTEXT.md). Each exists so feature code cannot drift when the underlying behavior changes:

- **Retry seam** (`registry.playerRetry`): one module owns retry-shaped work, so budgets, spacing, and cancellation stay uniform. Hand-rolled bind-generation counters and click-spacing loops drift apart and double-fire; spacing belongs in `minIntervalBetweenAttempts`.
- **Readiness seam** (`whenReady`): player-presence waits memoize per navigation generation, so a navigation never races a stale wait; generic DOM waits stay in `utils/dom/wait`.
- **Navigation gate:** events arriving while a pipeline run is in flight queue and drain after the run, so features never observe a half-navigated page.

## Decision log

- **2026-12-09: one home per fact** (plan 001, accepted): every rule lives in exactly one file: imperative guidance in `AGENTS.md`, term definitions in `CONTEXT.md`; duplicate copies are deleted on sight.
- **2026-12-21: startup budgets**: `AGENTS.md` ≤ 245 lines and `CONTEXT.md` ≤ 70 lines, enforced by the trim test in AGENTS.md → Keeping these files lean; context files shrink when they drift over budget.
- **2026-12-21: plan 001 escalations applied**: the Button Controller APIs table and the Repository Structure section were removed from AGENTS.md, and the Config Delivery seam paragraphs folded to one-line rules with details in CONTEXT.md (maintainer approved; the cut list lived in plan 001's "Declined deeper cuts").
