# Quirks

Non-obvious findings about YouTube's DOM, the extension platform, SPA navigation, and the build tooling: things that cost a search to rediscover. One dated entry per finding: what was observed, what it means for features, and where it bit us. Dates record when the entry was written up here; each cites its evidence. When this file passes ~150 lines, split it into `docs/quirks/<topic>.md`.

## YouTube DOM

- **2026-12-21: node reuse varies by element.** YouTube reuses card nodes for other videos, so a mask must recognise its own output or it gets restored over the new content (`keywordBlocklist/index.ts`); it reuses the actions row between watch pages, so the next video needs a fresh membership check (`saveToWatchLaterButton/index.ts` `onNavigate`); it reuses the watch player element across in-page navigations but swaps the shorts player element after one (`scrollWheelController/index.ts` resolves the player per event, not at enable time). Meaning: resolve elements per event; stash state must be keyed to its own output.
- **2026-12-21: `yt-navigate-start` payload is not guaranteed.** `pageType` and `url` are optional on every navigation build; readers fall back to the URL (`src/types/features.ts`).
- **2026-12-21: controls get restructured.** The shorts player's "more" button moved from `div#menu-button` into the controls' right cluster, where it is now pinned by its icon path (`automaticallyDisableAmbientMode/constants.ts`). When a structural selector churns, pin by icon or role.
- **2026-12-21: detached updates are invisible.** Navigation detaches or replaces headers mid-flight, so a write to the old element is silently lost. Rebuild into the live element (`playlistLength/controller.ts`) and re-query before reads (`automaticallyDisableAutoPlay/index.ts`).

## SPA navigation

- **2026-12-21: URL params change without a navigation.** Watch position (`t` / `start`), share tracking (`si`), `feature`, and `ab_channel` arrive via `replaceState` and used to re-run the full navigation pipeline for the same video; they are excluded from the signature (`src/utils/url/signature.ts`, `VOLATILE_URL_PARAMS`).
- **2026-12-21: bfcache keeps the document alive with features enabled.** A persisted `pagehide` must not tear down storage forwarding, and `pageshow` re-ensures the listener; the embedded script must not dispose its sessions on restore or the page comes back broken (`src/pages/content/index.ts`, `src/pages/embedded/index.ts`).
- **2026-12-21: mutations predating a subscription never reach the mutation bus.** The page has already mutated before we subscribe, so a deferred full sweep runs once after subscribe instead of an idle re-run loop that never stops (`keywordBlocklist/index.ts`, `DEFERRED_SCAN_DELAY_MS`).

## Extension APIs

- **2026-12-21: stacked embedded scripts on a long-lived tab.** Dev hot-swaps and re-injections can load the embedded script while the previous instance still lives; the page-world slot claim plus ready marker gate storage forwarding until exactly one instance is live (`src/utils/embedded/instanceLiveness.ts`; protocol: CONTEXT.md → Embedded instance liveness).

## Build and tooling

- **2026-12-21: YouTube throttles E2E per IP.** Somewhere between five and eight concurrent workers it serves "video unavailable" error pages that corrupt results into looking like test bugs; run one Playwright command at a time and keep targeted runs at `--workers=1` (`tests/README.md`).
- **2026-12-21: test entrypoints do not exist in release builds.** `test_setConfigValue` and the `yte-config-processing` signal compile out, so without a development build every UI assertion fails mysteriously; `tests/globalSetup.ts` checks and rebuilds before each run (`tests/README.md`).
