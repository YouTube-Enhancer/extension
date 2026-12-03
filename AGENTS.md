# Project Overview

This is a YouTube Enhancer browser extension that adds various features and customizations to the YouTube experience. It allows users to modify player behavior, UI elements, and functionality through a modular feature system.

# Architecture Overview

The project follows a modular architecture with a registry pattern for features. Features are organized as individual modules that can be registered and managed through a centralized system. The extension consists of multiple entry points (content script, popup, options page) that interact with the core feature system.

## Registry System

The extension uses a central `FeatureRegistry` to manage all features:

- **Registration**: All features are registered via `registerAllFeatures()` which imports and registers each feature module using a glob pattern
- **Execution Lifecycle**:
  1. `onInit` - runs once in the registry's single post-registration enable pass, before `onEnable`, and only for a feature that pass was still enabling (its page gate or config flipped during startup). Features already enabled when the pass runs are skipped, and a disabled feature is never reached, so init work for a normally-loaded feature belongs in `onEnable`
  2. `onEnable` - runs when feature is enabled (if implemented)
  3. `onDisable` - runs when feature is disabled (if implemented)
  4. `onConfigChange` - runs when configuration changes (if implemented)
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

**`onEnable` and `onDisable` are a required pair.** A feature that implements one without the other is invalid: it fails the `FeatureWithoutStateBranch`/`FeatureWithStateBranch` both-or-neither union in `src/features/_registry/types.ts` at compile time, and the runtime `isFeature` validation rejects it so the registry never registers it (a warning naming the feature is logged). Features that manage no state or DOM may implement neither.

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

- `src/` - Main source code directory containing all components and logic
- `src/components/` - React components used in the UI
- `src/features/` - Individual feature modules implementing specific enhancements
- `src/pages/` - Entry points for different extension pages (content, popup, options)
- `src/utils/` - Utility functions and shared logic
- `src/hooks/` - Custom React hooks
- `public/` - Static assets including localization files

# Feature / Module Development

## True Features

New functionality must be added as modules in the `src/features/` directory following the feature contract:

1. A main implementation file (`index.ts`)
2. A metadata file (`index.metadata.ts`)
3. Proper registration through the feature registry system
4. Implementation of lifecycle methods if needed

## Supporting Modules (NOT Features)

Modules inside `src/features/` that are not features include:

- `src/features/buttonController/` - Button lifecycle management, split into:
  - `ButtonController.ts` - Button CRUD, tracked state, theme helpers
  - `containerTracking.ts` - Fullscreen/theater/geometry observers, container creation
  - `featureMenu.ts` - Menu DOM, event listeners, item management
- `src/features/_registry/` - Feature registry system including `createCssToggleFeature` factory

These modules do not have registration in the feature registry and are not independently toggleable.

## Developer Rules

### What Qualifies as a Feature:

- Must be registered in the feature registry
- Implements lifecycle methods (`onEnable`, `onDisable`)
- Has feature metadata
- Is independently toggleable via settings
- Has a dedicated configuration schema

### When NOT to Create a Feature:

- For utility functions used across features
- For shared logic modules
- For UI helpers that don't manage state or DOM changes
- For modules that are only imported by other features

### Where to Put Shared Logic:

- Use `src/utils/` for general utilities
- Use `src/features/buttonController/` for button and feature-menu helpers (the feature menu is infrastructure, not a registered feature)

## CSS Toggle Features

Features that only toggle a CSS class on `document.body` should use the `createCssToggleFeature` factory:

```ts
import "./index.css";
import { metadata } from "./index.metadata";
import { createCssToggleFeature } from "@/src/features/_registry/createCssToggleFeature";
export default createCssToggleFeature(metadata);
```

The factory derives the CSS class from the feature ID (`yte-` + camelCase→kebab-case). Each feature still needs its own `index.css` and `index.metadata.ts` files.

## Config Toggle Features

Features whose whole lifecycle is "apply the config to the page, tear it down when off" should use the `createConfigToggleFeature` factory instead of hand-writing lifecycle callbacks:

```ts
import { metadata } from "./index.metadata";
import { createConfigToggleFeature } from "@/src/features/_registry/createConfigToggleFeature";

export default createConfigToggleFeature(metadata, (config) => {
	// apply config to the page; config is null when the feature is off (tear down)
});
```

The factory wires `onEnable` / `onConfigChange` / `onNavigate` → `apply(config)` and `onDisable` → `apply(null)`. `apply` must be idempotent (navigation and config changes re-run it against an already-applied page). Prefer it over `createCssToggleFeature` when the applied state is more than one body class or depends on config values (per-page toggles, custom properties, a second DOM write); keep `createCssToggleFeature` for a single body-class toggle.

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

Disposers run **after** `onDisable`, even when `onDisable` throws partway, and they also run on the light page-teardown path that skips `onDisable`. That is why they replace manual `eventManager.removeEventListener*` calls in `onDisable`.

**Keep teardown in the shared lifecycle function when:**

- It must also run on `onNavigate` or `onConfigChange` (to drop the old listeners before re-adding fresh ones) - a disposer only runs on disable, so it cannot cover those paths.
- Listener removal has to happen **before** other work inside `onDisable` - disposers run after, so they would be too late.

Button features need no disposer for their button listeners: the default `remove` behavior already calls `eventManager.removeEventListeners(featureId)`.

## Button Controller APIs

Features should use name-based controller APIs instead of reaching into the DOM directly:

| Prefer                                      | Instead of                                                              | Why                               |
| ------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------- |
| `updateFeatureButtonIconByName(name, icon)` | `getFeatureButton(name)` → `updateFeatureButtonIcon(el, icon)`          | No DOM lookup needed              |
| `updateFeatureMenuItemLabel(name, text)`    | `getFeatureIds(name)` → `document.getElementById(id).textContent = ...` | Encapsulates menu DOM             |
| `getTrackedButtonChecked(name)`             | `getFeatureMenuItem(name)?.ariaChecked === "true"`                      | Reads from tracked state, not DOM |
| `updateFeatureButtonChecked(name, checked)` | Direct `setAttribute("aria-checked", ...)`                              | Syncs DOM + tracked state         |
| `hasFeaturesInMenu()`                       | `featuresInMenu.size > 0`                                               | No mutable Set export             |

**Button placement:** Orchestrator calls `buttonPlacement` directly (`placeFeatureButtons` / `placeFeaturesByPriority` / `invalidateCache`). Tracked buttons and container nodes live in `buttonPlacementState`. Button config resolves with `resolveButtonConfig(config, featureId, buttonName)` from metadata (`button` vs `buttons` path) — do not probe both shapes at call sites.

# Runtime Lifecycle

1. Extension initializes by registering all features through `registerAllFeatures()`
2. Feature registry loads user settings and applies them to enable/disable features
3. Content script runs on YouTube pages, while popup and options pages provide UI for configuration
4. Navigation changes trigger re-execution of relevant features
5. Features respond to configuration changes via `onConfigChange`

## Config Delivery

Features access configuration through three mechanisms, in order of preference:

1. **Lifecycle callbacks** — `onEnable(config)`, `onDisable(config)`, `onConfigChange(config)` receive config directly. Stateful features get `lastConfig ?? feature.defaults` so lifecycle never sees an unseeded hole.

2. **`featureConfigManager.getLastOr(id, defaults)`** — Synchronous read of any feature's cached config. Use this in event handlers, button click callbacks, or cross-feature reads. `getLast(id)` returns `undefined` when unseeded and never throws; prefer `getLastOr` with metadata defaults when a value is required.

3. **Core slices via `configProvider`** — For core features not in the registry (`onScreenDisplay`, `featureMenu`, `deepDarkCSS`). Seeded at startup, fed by config change broadcasts. Examples: `getOnScreenDisplayConfig()`, `getFeatureMenuConfig()`, `getDeepDarkCSSConfig()`. Core-slice setters (`setDeepDarkCSSConfig`, etc.) write through the same store.

**Config store write rule:** `configProvider` is the sole writer. Bootstrap and navigation call `seed` / `reseedForNavigation`; storage broadcasts and orchestrator config changes go through `applyFeatureConfig`. Do not call `featureConfigManager.setLast` from feature modules.

**Retry seam:** All retry-shaped work goes through `registry.playerRetry` (`featurePlayerManager`). Budgets live on `PlayerRetryConfig` (`interval`, `maxAttempts`, `minIntervalBetweenAttempts`, …). Cancellation is generation supersede + optional `signal` + a lifecycle token aborted by `cancelRetries` before `onDisable`. Do not hand-roll bind-generation counters or click-spacing loops; put spacing in `minIntervalBetweenAttempts`.

**Readiness seam:** Player presence is `whenReady(target, options)` from `@/src/utils/dom/readiness`. Prefer it over `waitForElement` for `#movie_player` / shorts player / player-ready. `pagePlayer` and `pagePlayerReady` memoize per navigation generation; other targets are one-shot budgets. Generic DOM waits stay in `@/src/utils/dom/wait`. A timed-out memoized wait is cleared so the next call (playerRetry) starts fresh.

**Navigation gate:** Events that arrive while a navigation pipeline run is in flight are queued and drained after the run. Signature + `VOLATILE_URL_PARAMS` live in `@/src/utils/url/signature`. Classify pages with the `is*Page` helpers in `@/src/utils/url`.

**Do NOT use `waitForSpecificMessage("options"...)` for feature-internal config access.** This function is only for infrastructure: bootstrap, navigation re-reads, locale changes, and devtools. It has a 30s timeout but creates a message bus round-trip that is always slower than a synchronous store read. Documented exception: `videoHistory`'s scoped-entry read (`requestStoredVideoEntry`) is a feature-path bus read on purpose — the page-side store only holds the load-time video's entry (`scopeStateForPage`), so per-navigation scoping has no synchronous equivalent; it overrides the default budget with a 500 ms timeout and warns loudly when it expires rather than failing silently (verified by investigation; see the in-code comment in `src/features/videoHistory/utils.ts`).

# Build and Dev Commands

- `pnpm install` - Install dependencies
- `pnpm run dev` - Watch mode with hot reload and HMR (`tsx src/pipeline/dev.ts`): both Vite builds stay running and write straight into `dist/Chrome` (`pnpm run dev:firefox` targets `dist/Firefox`). A WebSocket (preferred port 40251, a free one if Windows reserves it; the bound port is written to dev-reload.json in the output folder, which the worker reads on every connection attempt, and a ping every 20 s keeps the worker alive) tells the loaded development build what changed: an embedded-script change is swapped inside open YouTube tabs without a page reload (features are disabled and re-enabled in place), a content-script change is re-injected, and a background or manifest change reloads the extension. The options, popup and devtools pages are served from a Vite dev server (preferred port 40252) with React Fast Refresh, so a component edit applies in place; the manifest written in this mode allows that origin in `content_security_policy.extension_pages`, and Monaco's workers are created from the extension's own build. Chrome only; `--no-hmr` falls back to reloading the pages, `--no-hot-reload` turns the channel off. Release-only steps are skipped; the README feature list is still regenerated. Adding a new locale file needs a restart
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
- `pnpm run test:unit` - Run unit tests (pure logic; no browser)
- `pnpm run verify` - Run lint, typecheck and build (the full local gate; not behavioral verification)

**Note:** Always use `pnpm run typecheck` instead of calling `tsc` directly. Use `pnpm run lint` and `pnpm run lint:fix` for linting.

# Code Conventions

- TypeScript is used throughout the project
- Features follow a consistent pattern with metadata files
- Component names use PascalCase
- Files are organized by feature or function
- Cross-module imports use the `@/src/...` alias, which is rooted at the src directory (for example `@/src/utils/dom/wait`); files in the same folder may import each other with `./`. Do not use `../` paths.
