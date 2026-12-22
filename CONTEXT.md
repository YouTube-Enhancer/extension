# Domain glossary

Terms used by architecture reviews, AGENTS.md, and feature code. Keep this file current when a deepened module names a new concept.

## Config store

The single in-page owner of extension configuration for the content/embedded runtime. Implemented by `src/ui/configProvider.ts`.

- **Sole writer:** the store itself — write rules live in AGENTS.md → Config Delivery (`seed` / `reseedForNavigation` / `applyFeatureConfig`).
- **Reads:** `configProvider.getConfig` / `getConfigOr` per feature; core-slice getters (`getDeepDarkCSSConfig`, `getFeatureMenuConfig`, `getOnScreenDisplayConfig`).
- **Contract:** `getConfig` returns `undefined` when unseeded and never throws; lifecycle callbacks receive `lastConfig ?? feature.defaults`.
- **Feature config cache:** the per-feature Map of last-applied configs (`featureConfigManager`) — store-internal, imported only by `configProvider`. Never a second public answer.
- **Observation:** `configProvider.subscribe(fn)` → `{ type: "feature" | "core" | "resync", ... }`, returns an unsubscribe fn; `coreFeatures` rebinds the feature menu from a `core`/`featureMenu` change instead of a hand-rolled notify.
- **Core config slices:** `deepDarkCSS`, `featureMenu`, `onScreenDisplay` — not registry features; seeded with the snapshot, updated through provider setters that write the same store.

## Readiness seam

Player-presence waits live in `src/utils/dom/readiness.ts` behind `whenReady(target, options)`. No `pageReadiness` module — call sites import readiness directly.

- **Targets:** `pagePlayer`, `pagePlayerReady`, `moviePlayer`, `belowPlayerRoot`, `playerControls`, `playerShell`.
- **Memo:** generation-shared for `pagePlayer` / `pagePlayerReady`; other targets are one-shot budget waits; a timed-out memoized wait is cleared so the next call (playerRetry) starts fresh.
- **Live refine:** `refineLiveFlagFromPlayer` (isLive poll, no URL-classification import); `refinePageTypeFromPlayer` in `utils/url` owns the watch gate + page-type cache write.
- **Generic waits** (`waitForElement`, `waitForAllElements`) stay in `src/utils/dom/wait` — never for the player; use `whenReady`.
- **Mutation bus:** detached subscriber parents observed (refcounted roots; `domMutationBusCapabilities.supportsDetachedSubtrees` = true).

## Retry seam

One in-process module for retry-shaped work: `featurePlayerManager` behind `registry.playerRetry`.

- **Interface:** `playerRetry(key, tasks, taskNames, config)`; budgets live on `PlayerRetryConfig` (`interval`, `maxAttempts`, `overallTimeout`, `minIntervalBetweenAttempts`, `pageTypes`, `skipPageGate`) and cancellation (`signal`, lifecycle token).
- **Keys:** feature ids, core features (`featureMenu`), and `"navigation"` for signature retries.
- **Cancellation:** generation supersede per key; optional caller `AbortSignal`; lifecycle token aborted by `cancelRetries` **before** `onDisable`; `onPlayerStateChange` re-queues check the token.
- **Not behind this seam:** page-readiness waits (`whenReady`) — see the Readiness seam.

## Enablement entry points

- **Cold load:** `registry.enableRegisteredForCurrentPage()` — page-matching features not yet enabled; priority placement batch then lifecycle.
- **SPA navigation:** `runNavigationPipeline` — reseed config, diff page + config, per-feature work list.
- **No `enableAll`:** no full re-enable sweep entry exists.
- **Placement recheck:** `placementNeedsRecheck(outcomes)` on buttonPlacement; callers schedule, they do not re-encode outcome meaning.

## Navigation gate

The navigation manager owns the in-flight gate: events arriving during a pipeline run queue as one pending event, drained in `processNavigation`'s finally (after live-refine re-arm). Signature + `VOLATILE_URL_PARAMS` live in `src/utils/url/signature.ts`, not on the manager. Page classification uses the `is*Page` helpers in `src/utils/url`.

## Embedded instance liveness

Page-wide protocol preventing stacked embedded scripts and gating content-script storage forwarding.

- **Module:** `src/utils/embedded/instanceLiveness.ts`
- **Slot:** `claimSlot` / `releaseSlot` / `getActiveSlotId` on `window.__yteEmbeddedActiveId` (page world).
- **Ready marker:** `markReady` sets `data-yte-embedded-ready` on `document.documentElement`; the content script `waitForReady`s before forwarding storage. The readiness marker is the liveness contract; takeover timing is caller config (`timeoutMs`, `onTakeover`) — see the module for dev/prod values.

## Placement

What button placement reports and owns after a pass.

- **Outcomes:** `deferred | inactive | landed | removed | unchanged` — owned by `buttonPlacement`; the navigation pipeline consumes outcomes without re-encoding their meaning.
- **State:** module-owned maps in `buttonPlacementState.ts` (tracked feature buttons by name, placement container nodes); name-based accessors only.
- **Button config path:** settings resolve via feature metadata (`button.path` = `button` or `buttons`) through `resolveButtonConfig(config, featureId, buttonName)` — no dual-shape probe at placement time.
