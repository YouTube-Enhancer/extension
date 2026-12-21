# Project Overview

YouTube Enhancer is a browser extension that adds features and customizations to the YouTube experience (player behavior, UI, functionality) through a modular feature system.

# Architecture Overview

The project is a modular feature system: individual feature modules register with a central `FeatureRegistry`, and the content script, popup, and options page entry points interact with it. Domain vocabulary for architecture work (seams, gates, placement terms) lives in `CONTEXT.md`.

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

- Features must be independently toggleable via settings
- Features must implement lifecycle methods if they manage state or DOM changes
- Features must not directly modify global state without cleanup
- All features are idempotent - can be enabled/disabled multiple times

# Repository Structure

- `src/features/` - individual feature modules (see Feature Contract)
- `src/components/`, `src/pages/`, `src/hooks/` - React UI and entry points (content, popup, options)
- `src/utils/` - shared utilities (see Where to Put Shared Logic)
- `public/` - static assets including localization files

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
- Never import one feature's internals from another feature.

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

## Button Controller APIs

Features should use name-based controller APIs instead of reaching into the DOM directly:

| Prefer                                      | Instead of                                                              |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| `updateFeatureButtonIconByName(name, icon)` | `getFeatureButton(name)` → `updateFeatureButtonIcon(el, icon)`          |
| `updateFeatureMenuItemLabel(name, text)`    | `getFeatureIds(name)` → `document.getElementById(id).textContent = ...` |
| `getTrackedButtonChecked(name)`             | `getFeatureMenuItem(name)?.ariaChecked === "true"`                      |
| `updateFeatureButtonChecked(name, checked)` | Direct `setAttribute("aria-checked", ...)`                              |
| `hasFeaturesInMenu()`                       | `featuresInMenu.size > 0`                                               |

**Button placement:** Orchestrator calls `buttonPlacement` directly (`placeFeatureButtons` / `placeFeaturesByPriority` / `invalidateCache`). Tracked buttons and container nodes live in `buttonPlacementState`. Button config resolves with `resolveButtonConfig(config, featureId, buttonName)` from metadata (`button` vs `buttons` path) — do not probe both shapes at call sites.

# Config Delivery

Features access configuration through three mechanisms, in order of preference:

1. **Lifecycle callbacks** — `onEnable`/`onDisable`/`onConfigChange` receive config directly; stateful features get `lastConfig ?? feature.defaults`.

2. **`configProvider.getConfigOr(id, defaults)`** — synchronous read of any feature's cached config; use in event handlers, click callbacks, and cross-feature reads. `getConfig` returns `undefined` when unseeded and never throws; prefer `getConfigOr` with defaults when a value is required.

3. **Core slices via `configProvider`** — for core features not in the registry (`onScreenDisplay`, `featureMenu`, `deepDarkCSS`); seeded at startup, fed by config change broadcasts (`getOnScreenDisplayConfig()`, `getFeatureMenuConfig()`, `getDeepDarkCSSConfig()`).

**Config store write rule:** `configProvider` is the sole writer. Bootstrap and navigation call `seed` / `reseedForNavigation`; storage broadcasts and orchestrator config changes go through `applyFeatureConfig`. The per-feature cache (`featureConfigManager`) is store-internal — only `configProvider` may import it, and feature modules never call `setLast`.

**Config store observation:** `configProvider.subscribe(fn)` reports writes (`feature` per `applyFeatureConfig`, `core` per core-slice setter, `resync` on `seed`/`reseedForNavigation`) and returns an unsubscribe fn. Use it instead of hand-serializing a write plus its follow-up at the call site; `coreFeatures` rebinds the feature menu this way.

**Retry seam:** All retry-shaped work goes through `registry.playerRetry` (`featurePlayerManager`); budgets live on `PlayerRetryConfig` (`interval`, `maxAttempts`, `minIntervalBetweenAttempts`, …). Cancellation is generation supersede + optional `signal` + a lifecycle token aborted by `cancelRetries` before `onDisable`. Do not hand-roll bind-generation counters or click-spacing loops; spacing goes in `minIntervalBetweenAttempts`.

**Readiness seam:** Player presence is `whenReady(target, options)` from `@/src/utils/dom/readiness` — prefer it over `waitForElement` for `#movie_player` / shorts player / player-ready. `pagePlayer` / `pagePlayerReady` memoize per navigation generation; other targets are one-shot budgets. Generic DOM waits stay in `@/src/utils/dom/wait`. A timed-out memoized wait is cleared so the next call (playerRetry) starts fresh.

**Navigation gate:** Events arriving while a navigation pipeline run is in flight queue and drain after the run. Signature + `VOLATILE_URL_PARAMS` live in `@/src/utils/url/signature`; classify pages with the `is*Page` helpers in `@/src/utils/url`.

**Do NOT use `waitForSpecificMessage("options"...)` for feature-internal config access.** It is infrastructure-only (bootstrap, navigation re-reads, locale changes, devtools): a message-bus round-trip with a 30 s timeout, always slower than a synchronous store read. Documented exception: `videoHistory`'s scoped-entry read (`requestStoredVideoEntry`) is a deliberate feature-path bus read — the page-side store only holds the load-time video's entry (`scopeStateForPage`), so per-navigation scoping has no synchronous equivalent; it uses a 500 ms budget and warns loudly on expiry (rationale: the in-code comment in `src/features/videoHistory/utils.ts`).

# Build and Dev Commands

- `pnpm install` - Install dependencies
- `pnpm run dev` - Watch mode with hot reload (`tsx src/pipeline/dev.ts`): builds write into `dist/Chrome` (`pnpm run dev:firefox` → `dist/Firefox`); embedded-script changes hot-swap inside open YouTube tabs (features re-enable in place), content-script changes re-inject, and background/manifest changes reload the extension; options/popup/devtools pages are served from a Vite dev server with React Fast Refresh. Chrome only; `--no-hmr` reloads pages instead, `--no-hot-reload` disables the channel. Release-only steps are skipped; adding a new locale file needs a restart.
- `pnpm run build` - Full build in one process (`tsx src/pipeline/build.ts`): pre-build checks, both Vite bundles in parallel, then manifests, output copies, README feature list, locale types and release ZIPs (ZIPs are skipped in development builds)
- `pnpm run build:pre` / `pnpm run build:bundle` / `pnpm run build:post` - The three pipeline stages on their own
- `pnpm run build:main` - Vite build for the extension pages only
- `pnpm run build:client` - Content and embedded script bundles only (`tsx src/pipeline/steps/buildContentScripts.ts`)
- `pnpm run build:locales` - Generate locale type definitions (`node node_modules/ts-json-as-const/index.js public/locales/en-US.json`). The output, `public/locales/en-US.json.d.ts`, is a generated file: it is gitignored and excluded from oxlint and oxfmt, so never edit or lint it by hand. The build regenerates it only when `en-US.json` is newer
- `pnpm run lint:readme` - Fails when README.md's feature list is stale; `pnpm run lint` runs it too. Every build regenerates the list, so commit README.md with a feature
- `pnpm run lint:manifest` - Fails when the generated feature-light manifest is stale; `pnpm run lint` and `pnpm run typecheck` run it too
- `pnpm run lint` - Run oxlint, then oxfmt `--check` on the code files, then the manifest and README feature-list checks
- `pnpm run lint:fix` - Run oxlint with `--fix` and oxfmt with `--write` on the code files
- `pnpm run lint:i18n` - Lint i18n constants
- `pnpm run typecheck` - Regenerate the locale type definitions, then TypeScript type check (`tsc --noEmit -p tsconfig.json`)
- `pnpm run format` - Format code with oxfmt
- `pnpm run test` - Run the Playwright E2E suite (chromium project; development build required, stop `pnpm run dev` first, one Playwright command at a time — full run rules in `tests/README.md`)
- **Full suite requires explicit permission**: never run the entire suite (`pnpm exec playwright test --project=chromium`) without asking the user first. It takes about an hour and stresses YouTube's rate limits. Default to targeted spec files instead: `pnpm exec playwright test <spec file> --project=chromium --workers=1`.
- `pnpm run test:unit` - Run unit tests (pure logic; no browser)
- `pnpm run verify` - Run lint, typecheck and build (the full local gate; not behavioral verification)
- `pnpm demos` - Record and encode the website's feature demos (`tsx scripts/record-demos.ts`): `--only <clipId>` (repeatable) narrows to clip ids, `--stale` records only scenarios that are new or whose files changed since their recording (content hash against the manifest; a plain run records everything), `--encode-only` re-encodes from the manifest without recording, `--no-encode` records without encoding. One run at a time (never concurrent with `pnpm test`); clips flagged `requiresAuth` need `pnpm run test:auth` first
- `pnpm demos:emit` - Copy recorded media into the sibling website checkout and regenerate its `feature-media.generated.ts` (generated, never hand-edited)

**Note:** Always use `pnpm run typecheck` instead of calling `tsc` directly. Use `pnpm run lint` and `pnpm run lint:fix` for linting.

# Demo Videos

The website's feature clips are recorded from scenario files by Playwright and encoded with ffmpeg; nothing is screen-captured by hand.

- **One scenario file per feature** in `scripts/demos/scenarios/`: a `FeatureDemo<K>` with `base` (the main clip) and `settings` (one clip per setting, keyed by the setting's exact config path, e.g. `"volumeBoost.mode"`). `scripts/demos/scenarios/index.ts` registers the file and `flattenFeatureDemos()` expands it into clips. Sibling `*Helpers.ts` modules are shared capture code, not registered features.
- **Clip fields:** `id` (unique clip id; `--only` matches this, not the feature name), `pageType`, `siteKey` (the settings-page slug), `featureId`, `caption` (rendered under the video on the site), `run(page)` (the demo itself), plus optional `setup` (persistent staging kept out of the clip), `requirements`, `requiresAuth`, `audio`, `kind: "still"`, `skipPlaybackCheck`, `sponsorBlock` (loads the real SponsorBlock extension alongside ours for clips that show its DOM).
- **The encoder validates every clip:** 4-30 s, 1280x720, h264, at most 3 MB; a clip outside the budget fails by name instead of shipping. Prefer waits the run already spends over new dwells, and keep totals well under 30 s.
- **Gates must be able to fail:** every visible claim is backed by `expect` / `expect.poll`; a gate that cannot fail is the bug this rule exists to prevent. Probe the real DOM before asserting a selector (never guess) and name the probed element in a comment.
- **Captions and gesture badges are burned in at record time** (`scripts/demos/captions.ts` holds the house rules; badges live in `scripts/demos/actionOverlay.ts`): present tense, about 60 characters, at least 2 s on screen; captions sit top-center, clear of the control bar and of the top-left gesture badge. Changing caption text means re-recording the clip.
- **Trim comes from the frames:** `scripts/demos/trimMarker.ts` flashes a marker during the settle and the trim origin is read back from the recording itself. Never reintroduce wall-clock trim math; it silently eats the clip's opening.
- **Recording realities:** set `PLAYWRIGHT_HEADLESS=1` to record with no browser windows at all (recommended for long runs: nothing on the desktop can interfere with a recording; the full pass, fullscreen, audio taps, and clipboard gates all work headless); `requiresAuth` clips need `pnpm run test:auth`; content-dependent subjects (feed scans) may fail with a "no subject" reason, which is the documented fallback rather than a code bug; run one Playwright-backed command at a time (never concurrent with `pnpm test`).
- **Shipping:** `pnpm demos:emit` copies media into the website checkout and rewrites `feature-media.generated.ts` (generated, never edited by hand); file stems are `<featureId>-<siteKey>` unless the prefix only repeats the site key. After changing scenarios run `pnpm run lint`, `pnpm run typecheck`, `pnpm run test:unit`, and emit when the media ships.

# Code Conventions

- TypeScript throughout; component names use PascalCase; match the style of neighboring files.
- Cross-module imports use the `@/src/...` alias, rooted at the src directory (e.g. `@/src/utils/dom/wait`); files in the same folder import with `./`. Do not use `../` paths.
