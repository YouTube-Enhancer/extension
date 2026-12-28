# Demo Videos

Commands: `pnpm demos` / `pnpm demos:emit` in AGENTS.md → Build and Dev Commands.

The website's feature clips are recorded from scenario files by Playwright and encoded with ffmpeg; nothing is screen-captured by hand.

- **One scenario file per feature** in `scripts/demos/scenarios/`, registered in `scripts/demos/scenarios/index.ts`. Sibling `*Helpers.ts` modules are shared capture code, not registered features.
- **Choose the exported type by clip count, and do not mix types for one feature's export:**
  - Exactly one clip: annotate it directly as `DemoScenario` (`featureId`, `id`, `caption`, `pageType`, `siteKey`, `run`, plus any optional clip fields). Do not wrap a lone clip in a `FeatureDemo` `base`.
  - More than one clip because individual settings get their own demos: annotate the export as `FeatureDemo<K>`, with `base` for the main clip and `settings` for one clip per setting, keyed by the setting's exact config path (e.g. `"volumeBoost.mode"`), so a typo'd or foreign setting cannot be keyed. `flattenFeatureDemos()` expands a `FeatureDemo` and stamps `featureId` on each clip; plain `DemoScenario` exports pass through unchanged. The manifest, emitter, and driver only ever see `DemoScenario`.
  - Generated collections are the exception: `deepDarkPresetStills` exports `DemoScenario[]` and the registry spreads it.
  - Helpers may return `FeatureDemoClip` (`DemoScenario` without `featureId`), but the exported demo in the scenario file still follows the rule above and supplies `featureId` itself when it annotates `DemoScenario`.
- **Clip fields:** `id` (unique clip id; `--only` matches this, not the feature name), `pageType`, `siteKey` (the settings-page slug), `featureId`, `caption` (rendered under the video on the site), `run(page)` (the demo itself), plus optional `setup` (persistent staging kept out of the clip), `requirements`, `requiresAuth`, `audio`, `kind: "still"`, `skipPlaybackCheck`, `sponsorBlock` (loads the real SponsorBlock extension alongside ours for clips that show its DOM).
- **The encoder validates every clip:** 4-30 s, 1280x720, h264, at most 3 MB; a clip outside the budget fails by name instead of shipping. Prefer waits the run already spends over new dwells, and keep totals well under 30 s.
- **Gates must be able to fail:** every visible claim is backed by `expect` / `expect.poll`; a gate that cannot fail is the bug this rule exists to prevent. Probe the real DOM before asserting a selector (never guess) and name the probed element in a comment.
- **Captions and gesture badges are burned in at record time** (`scripts/demos/captions.ts` holds the house rules; badges live in `scripts/demos/actionOverlay.ts`): present tense, about 60 characters, at least 2 s on screen; captions sit top-center, clear of the control bar and of the top-left gesture badge. Changing caption text means re-recording the clip.
- **Trim comes from the frames:** `scripts/demos/trimMarker.ts` flashes a marker during the settle and the trim origin is read back from the recording itself. Never reintroduce wall-clock trim math; it silently eats the clip's opening.
- **Recording realities:** recording is headless by default, with no browser windows at all (recommended for long runs: nothing on the desktop can interfere with a recording; the full pass, fullscreen, audio taps, and clipboard gates all work headless; set `PLAYWRIGHT_HEADED=1` to watch a run live, `PLAYWRIGHT_HEADLESS=1` is accepted but redundant); `requiresAuth` clips need `pnpm run test:auth`; content-dependent subjects (feed scans) may fail with a "no subject" reason, which is the documented fallback rather than a code bug; run one Playwright-backed command at a time (never concurrent with `pnpm test`).
- **Shipping:** `pnpm demos:emit` copies media into the website checkout and rewrites `feature-media.generated.ts` (generated, never edited by hand); file stems are `<featureId>-<siteKey>` unless the prefix only repeats the site key. After changing scenarios run `pnpm run lint`, `pnpm run typecheck`, `pnpm run test:unit`, and emit when the media ships.

A complete example scenario: CONTRIBUTING.md → Feature Demo Videos.
