# Project Overview

YouTube Enhancer is a browser extension that adds features and customizations to the YouTube experience (player behavior, UI, functionality) through a modular feature system.

# Before you start

- **Feature work:** the Feature Contract below; the step-by-step blueprint is CONTRIBUTING.md → The Feature Contract.
- **Architecture:** terms in `CONTEXT.md`, design story in `docs/ARCHITECTURE.md`.
- **Testing:** `tests/README.md` (running, auth, writing specs, quarantine).
- **Demos:** `docs/DEMOS.md`. **Build pipeline:** `docs/BUILD.md`. **Non-obvious findings:** `docs/QUIRKS.md`.

# Architecture Overview

The project is a modular feature system: individual feature modules register with a central `FeatureRegistry`, and the content script, popup, and options page entry points interact with it. Domain vocabulary for architecture work (seams, gates, placement terms) lives in `CONTEXT.md`; the design story and decision log live in `docs/ARCHITECTURE.md`.

## Registry System

The extension uses a central `FeatureRegistry` to manage all features:

- **Registration**: All features are registered via `registerAllFeatures()` which imports and registers each feature module using a glob pattern
- **Execution lifecycle**: `onInit` → `onEnable` → `onDisable` / `onConfigChange`. The authoritative rules (including the `onInit` gate) live in Feature Contract → Lifecycle Methods below.
- **Navigation Handling**: The registry listens to navigation changes and re-runs relevant features
- **Dependencies**: Features can specify page dependencies using `dependencies.includePages` or `dependencies.excludePages`
- **Buttons**: Features with buttons automatically handle placement logic based on configuration

## Feature Contract

Only modules that follow this contract qualify as features:

### Required Files (for true features):

1. `index.ts` - Main implementation module
2. `index.metadata.ts` - Metadata file created using `createFeatureMetadata`
3. Registered in the feature registry via `registerAllFeatures()`

### Lifecycle Methods:

- `onEnable(config)` - Runs when feature is enabled
- `onDisable(config)` - Runs when feature is disabled
- `onConfigChange(config)` - Runs when configuration changes
- `onInit(config)` - Runs once in the post-registration enable pass, before `onEnable`, and only for features that pass enables; features enabled during registration never get it (optional)

**`onEnable` and `onDisable` are a required pair.** A feature with only one fails the `FeatureWithoutStateBranch`/`FeatureWithStateBranch` both-or-neither union in `src/features/_registry/types.ts` at compile time, and runtime `isFeature` validation rejects it (a warning names the feature). Features that manage no state or DOM may implement neither.

### Registration Requirements:

1. Must be registered in the registry via `registry.register(feature)`
2. Must have a valid `metadata` object with `id`, `defaults`, and `schemaInput`
3. Must use the `createFeature()` wrapper (provides typed `config` on lifecycle callbacks without `satisfies` at each call site)

### Constraints:

- Features must be independently toggleable via settings (the settings UI toggles each feature alone, so a feature coupled to another cannot be one)
- Features must implement lifecycle methods if they manage state or DOM changes
- Features must not directly modify global state without cleanup
- All features are idempotent - can be enabled/disabled multiple times; navigation and config changes re-run lifecycle against an already-applied page

# Feature / Module Development

## True Features

New functionality is added as modules in `src/features/` and must satisfy the Feature Contract above (`index.ts` + `index.metadata.ts` + registration + lifecycle rules).

## Supporting Modules (NOT Features)

Modules inside `src/features/` that are not features include:

- `src/features/buttonController/` - button/menu/placement infrastructure (ButtonController, containerTracking, featureMenu, buttonPlacement, resolveButtonConfig)
- `src/features/_registry/` - the feature registry, factories (`createCssToggleFeature`, `createConfigToggleFeature`), and lifecycle plumbing

These modules do not have registration in the feature registry and are not independently toggleable.

## Developer Rules

### When NOT to Create a Feature:

- Utility functions, shared logic, stateless UI helpers, or modules only imported by other features — none of these are features.

### Where to Put Shared Logic:

- General utilities → `src/utils/`; button and feature-menu helpers → `src/features/buttonController/` (the feature menu is infrastructure, not a registered feature).
- Never import one feature's internals from another feature: features enable and disable independently, and cross-feature internals couple their lifecycles.

## CSS Toggle Features

Features that only toggle a CSS class on `document.body` should use the `createCssToggleFeature` factory:

```ts
import "./index.css";
import { metadata } from "./index.metadata";
import { createCssToggleFeature } from "@/src/features/_registry/createCssToggleFeature";
export default createCssToggleFeature(metadata);
```

The factory derives the class from the feature ID (`yte-` + camelCase→kebab-case); the feature still needs its own `index.css` and `index.metadata.ts`.

## Config Toggle Features

Features whose whole lifecycle is "apply the config to the page, tear it down when off" should use the `createConfigToggleFeature` factory instead of hand-writing lifecycle callbacks:

```ts
import { metadata } from "./index.metadata";
import { createConfigToggleFeature } from "@/src/features/_registry/createConfigToggleFeature";

export default createConfigToggleFeature(metadata, (config) => {
	// apply config to the page; config is null when the feature is off (tear down)
});
```

The factory wires `onEnable` / `onConfigChange` / `onNavigate` → `apply(config)` and `onDisable` → `apply(null)`; `apply` must be idempotent (navigation and config changes re-run it against an already-applied page). Prefer it over `createCssToggleFeature` when the applied state is more than one body class or depends on config values; keep `createCssToggleFeature` for a single body-class toggle.

## Button Features

Button features define a `buttons` array with `add` and optional `remove`/`onRemove` callbacks:

- `add(config)` - Required. Adds the button via `addFeatureButton`.
- `remove(placement)` - Optional. Overrides the default remove entirely.
- `onRemove(placement)` - Optional. Runs after the default remove for extra cleanup.

**Default remove behavior** (when `remove` is omitted): calls `removeFeatureButton(name, placement)` then `eventManager.removeEventListeners(featureId)`. Most features need no custom remove.

**Button placement:** Orchestrator calls `buttonPlacement` directly (`placeFeatureButtons` / `placeFeaturesByPriority` / `invalidateCache`). Tracked buttons and container nodes live in `buttonPlacementState`. Button config resolves with `resolveButtonConfig(config, featureId, buttonName)` from metadata (`button` vs `buttons` path) — do not probe both shapes at call sites.

## Feature Teardown (Disposers)

Prefer the disposer API for a feature's **disable-only listener cleanup** instead of removing event listeners by hand in `onDisable`. Register the teardown in `onEnable` with `registry.on(featureId, name, fn)` (usually `name: "events"` and `fn: () => eventManager.removeEventListeners(featureId)`):

```ts
onEnable: () => {
	// ...attach listeners...
	registry.on(featureId, "events", () => eventManager.removeEventListeners(featureId));
},
onDisable: () => {
	// ...state / DOM teardown only; no manual eventManager listener removal...
}
```

Disposers run **after** `onDisable` — even when `onDisable` throws partway — and on the light page-teardown path that skips `onDisable`. That is why they replace manual `eventManager.removeEventListener*` calls in `onDisable`.

**Keep teardown in the shared lifecycle function when:**

- It must also run on `onNavigate` or `onConfigChange` (to drop the old listeners before re-adding fresh ones) - a disposer only runs on disable, so it cannot cover those paths.
- Listener removal has to happen **before** other work inside `onDisable` - disposers run after, so they would be too late.

Button features need no disposer for their button listeners: the default `remove` behavior already calls `eventManager.removeEventListeners(featureId)`.

# Config Delivery

Features access configuration through three mechanisms, in order of preference:

1. **Lifecycle callbacks** — `onEnable`/`onDisable`/`onConfigChange` receive config directly; stateful features get `lastConfig ?? feature.defaults`.

2. **`configProvider.getConfigOr(id, defaults)`** — synchronous read of any feature's cached config; use in event handlers, click callbacks, and cross-feature reads. `getConfig` returns `undefined` when unseeded and never throws; prefer `getConfigOr` with defaults when a value is required.

3. **Core slices via `configProvider`** — for core features not in the registry (`onScreenDisplay`, `featureMenu`, `deepDarkCSS`); seeded at startup, fed by config change broadcasts (`getOnScreenDisplayConfig()`, `getFeatureMenuConfig()`, `getDeepDarkCSSConfig()`).

**Config store write rule:** `configProvider` is the sole writer (a second writer would race `seed` against `applyFeatureConfig` and desync the per-feature cache). Bootstrap and navigation call `seed` / `reseedForNavigation`; storage broadcasts and orchestrator config changes go through `applyFeatureConfig`. The per-feature cache (`featureConfigManager`) is store-internal — only `configProvider` may import it, and feature modules never call `setLast`.

**Config store observation:** `configProvider.subscribe(fn)` reports writes (`feature` per `applyFeatureConfig`, `core` per core-slice setter, `resync` on `seed`/`reseedForNavigation`) and returns an unsubscribe fn. Use it instead of hand-serializing a write plus its follow-up at the call site; `coreFeatures` rebinds the feature menu this way.

**Retry seam:** All retry-shaped work goes through `registry.playerRetry` (`featurePlayerManager`); do not hand-roll bind-generation counters or click-spacing loops (spacing goes in `minIntervalBetweenAttempts`). Details: `CONTEXT.md` → Retry seam.

**Readiness seam:** Player presence waits use `whenReady` from `@/src/utils/dom/readiness`, never `waitForElement`; generic DOM waits stay in `@/src/utils/dom/wait`. Details: `CONTEXT.md` → Readiness seam.

**Navigation gate:** Events arriving while a pipeline run is in flight queue and drain after it; page classification uses the `is*Page` helpers in `@/src/utils/url`. Details: `CONTEXT.md` → Navigation gate.

**Do NOT use `waitForSpecificMessage("options"...)` for feature-internal config access.** It is infrastructure-only (bootstrap, navigation re-reads, locale changes, devtools): a message-bus round-trip with a 30 s timeout, always slower than a synchronous store read. Documented exception: `videoHistory`'s scoped-entry read (`requestStoredVideoEntry`) is a deliberate feature-path bus read — the page-side store only holds the load-time video's entry (`scopeStateForPage`), so per-navigation scoping has no synchronous equivalent; it uses a 500 ms budget and warns loudly on expiry (rationale: the in-code comment in `src/features/videoHistory/utils.ts`).

# Build and Dev Commands

- `pnpm install` - Install dependencies
- `pnpm run dev` - Watch mode with hot reload (`tsx src/pipeline/dev.ts`), Chrome only: builds write into `dist/Chrome` (`pnpm run dev:firefox` → `dist/Firefox`); reload behavior (embedded hot-swap, content-script re-inject, Vite dev server for options/popup/devtools) and flags (`--no-hmr`, `--no-hot-reload`) in `docs/BUILD.md`
- `pnpm run build` - Full build in one process (`tsx src/pipeline/build.ts`): pre-build checks, both Vite bundles in parallel, then manifests, output copies, README feature list, locale types and release ZIPs (skipped in development builds); mechanics in `docs/BUILD.md`
- `pnpm run build:pre` / `pnpm run build:bundle` / `pnpm run build:post` - The three pipeline stages on their own
- `pnpm run build:main` - Vite build for the extension pages only
- `pnpm run build:client` - Content and embedded script bundles only (`tsx src/pipeline/steps/buildContentScripts.ts`)
- `pnpm run build:locales` - Generate locale type definitions (`node node_modules/ts-json-as-const/index.js public/locales/en-US.json`). The output, `public/locales/en-US.json.d.ts`, is a generated file: it is gitignored and excluded from oxlint and oxfmt, so never edit or lint it by hand. The build regenerates it only when `en-US.json` is newer
- `pnpm run build:svg-types` - Generate the SVG element type definitions (`node scripts/generateSvgElementTypes.mjs`); `pnpm run lint` and `pnpm run typecheck` run it first
- `pnpm run lint:readme` - Fails when README.md's feature list is stale; `pnpm run lint` runs it too. Every build regenerates the list, so commit README.md with a feature
- `pnpm run lint:manifest` - Fails when the generated feature-light manifest is stale; `pnpm run lint` and `pnpm run typecheck` run it too
- `pnpm run lint` - Regenerate the SVG and locale types, then run oxlint, then oxfmt `--check` on the code files, then the manifest and README feature-list checks
- `pnpm run lint:fix` - Run oxlint with `--fix` and oxfmt with `--write` on the code files
- `pnpm run lint:i18n` - Lint i18n constants
- `pnpm run typecheck` - Regenerate the SVG and locale type definitions, run `lint:manifest`, then TypeScript type check (`tsc --noEmit -p tsconfig.json`)
- `pnpm run format` - Format code with oxfmt
- `pnpm run test` - Run the Playwright E2E suite (chromium project; development build required, stop `pnpm run dev` first, one Playwright command at a time — full run rules in `tests/README.md`)
- **Full suite requires explicit permission**: never run the entire suite (`pnpm exec playwright test --project=chromium`) without asking the user first. It takes about an hour and stresses YouTube's rate limits. Default to targeted spec files instead: `pnpm exec playwright test <spec file> --project=chromium --workers=1`.
- `pnpm run test:unit` - Run unit tests (pure logic; no browser)
- `pnpm run sponsorblock:fetch` - Fetch the pinned SponsorBlock build the tests depend on (`tsx scripts/fetch-sponsorblock.ts`)
- `pnpm run verify` - Run lint, typecheck, unit tests and build (the full local gate; not behavioral verification)
- `pnpm demos` - Record and encode the website's feature demos (`tsx scripts/record-demos.ts`): `--only <clipId>` (repeatable) narrows to clip ids, `--stale` records only scenarios that are new or whose files changed since their recording (content hash against the manifest; a plain run records everything), `--encode-only` re-encodes from the manifest without recording, `--no-encode` records without encoding. One run at a time (never concurrent with `pnpm test`); clips flagged `requiresAuth` need `pnpm run test:auth` first
- `pnpm demos:emit` - Copy recorded media into the sibling website checkout and regenerate its `feature-media.generated.ts` (generated, never hand-edited)
- `pnpm run crowdin:screenshots` - Capture UI context screenshots and upload them to Crowdin with per-string region tags (`tsx scripts/crowdin-screenshots.ts`; needs `CROWDIN_TOKEN`; `--dry-run`, `--list`, `--probe` modes)
- `pnpm run update:deepdark` / `pnpm run update:deepdark-css` / `pnpm run update:deepdark-presets` - Regenerate `src/deepDarkMaterialCSS.ts` and/or `src/deepDarkPresets.ts` from the upstream DeepDark user.css
- `pnpm run prepare` - Install the Husky git hooks; pnpm runs it automatically during `pnpm install`

**Note:** Always use `pnpm run typecheck` instead of calling `tsc` directly. Use `pnpm run lint` and `pnpm run lint:fix` for linting.

# Testing

E2E guide in `tests/README.md` (running, auth, writing a spec, the coverage battery, quarantine and flaky conventions). Rules that matter every time: development build required, stop `pnpm run dev` first, one Playwright command at a time, targeted runs with `--workers=1`, and never the full suite without asking first; the command list above has the details.

# Demo Videos

Recording and encoding guide: `docs/DEMOS.md`. Commands are in Build and Dev Commands above (`pnpm demos`, `pnpm demos:emit`).

# Code Conventions

- TypeScript throughout; component names use PascalCase; match the style of neighboring files.
- Cross-module imports use the `@/src/...` alias, rooted at the src directory (e.g. `@/src/utils/dom/wait`); files in the same folder import with `./`. Do not use `../` paths.
- Comments explain why, especially where behavior depends on YouTube's DOM or the extension APIs; those surfaces change without our commits.

# Keeping these files lean

These files load at the start of every session, so they cost context even when the task does not need them. Budgets: `AGENTS.md` ≤ 245 lines, `CONTEXT.md` ≤ 70 lines, a `docs/` guide ≤ 200 lines (then split). Guides only: analysis/ledger corpora (`docs/open-*.md`, failure ledgers) are reference material read wholesale and exempt from the guide budget; `CONTRIBUTING.md` is out of scope here (open question).

Trim when a file passes its budget, or at the end of a working day:

- One fact, one place: delete copies across files; keep the copy that loads where it is needed.
- Delete what is done or stale: history is in git, plans record decisions.
- Compress to the key: the rule, when it applies, its why in a clause. Cut examples that do not change what an agent does.
- Move task-specific content into that task's doc, leave a pointer.
- The test: would a fresh agent act the same, without searching, from the trimmed text alone?
