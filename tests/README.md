# E2E tests

This branch carries the extension's end-to-end suite: Playwright driving real YouTube pages with the extension loaded. Almost everything is a feature spec.

## Running

The build must be a development build — the test entrypoints (`test_setConfigValue`, the `yte-config-processing` signal) are compiled out of release builds. `tests/globalSetup.ts` checks this before every run and rebuilds when the dist is missing or stale, but if you've been running `pnpm run dev`, stop it first: dev mode rewrites the page HTML to point at a localhost Vite server, and with no server running every UI assertion fails mysteriously.

```
pnpm exec playwright test src/features/__tests__/removeRedirect.spec.ts --project=chromium --workers=1   # one spec
pnpm exec playwright test --project=chromium                                                             # everything
pnpm exec playwright test --project=chromium --grep "persists after"                                     # filter by test name
pnpm exec playwright test src/features/__tests__/removeRedirect.spec.ts --trace on                       # record a trace for debugging
```

Iterate on `--workers=1` with one file; the full suite defaults to 5 workers (`PLAYWRIGHT_WORKERS` overrides). Don't push past ~5: YouTube throttles per IP and starts serving "video unavailable" error pages somewhere between five and eight concurrent workers, which corrupts results in ways that look like test bugs. One Playwright command at a time — parallel invocations fight over the same browser profile.

Runs are headless by default while keeping the saved login profile; set `PLAYWRIGHT_HEADED=1` for a visible window (`PLAYWRIGHT_HEADLESS=1` still works but is now redundant).

## Authentication

Not every test needs a login, but a meaningful subset does: specs covering login-required page types (home, members-only content, that sort of thing — the list is `loginRequiredPages` in `src/utils/_tests/utils.ts`) guard themselves with `test.skip(!hasAuthState(), ...)`, so on a full-suite run without a session they show up as skips rather than failures. About 14 spec files do this.

When the session exists, tests run against it: the profile lives at `playwright/.auth-profile` and persists between runs, `playwright.config.ts` copies it into every browser context, and `pnpm run test:auth` (see `scripts/auth-setup.mjs`) sets it up. `src/utils/_tests/auth.ts` exposes `hasAuthState()` if you need the same guard in a new spec — and note it always returns false under `CI=1`, because the config doesn't copy the profile into the context in CI mode, so CI runs skip the login-required tests even if the profile is on disk.

## Layout

- `src/features/__tests__/<featureId>.spec.ts` — one spec per feature, named after the feature id. This is where you write tests.
- `src/features/__tests__/base.spec.ts.template` — the spec template. When [`tests/globalSetup.ts`](globalSetup.ts) runs (the Playwright `globalSetup` hook), `generateMissingFeatureTests()` fills it in for any registered feature that has no spec, or an empty one left from the old empty-template days, so every new feature lands with the bare-minimum contract in place: disabled in the shipped defaults, a clean load on its first target page, and no page-gate leaks. The lifecycle sequence (reload, in-page navigation, disable, re-enable) belongs to the registry-wide sweep from issue #1479, not to each spec; fill in the feature's own effect tests after that.
- `src/features/__tests__/__generated__/` — generated selector helpers, not tests. Hide-features get their target selectors here (`hideFeatureSelectors`), so a spec never hardcodes YouTube's class names for things it only hides.
- `tests/test-settings*.json` — deliberately broken/legacy/conflicting settings files used by `src/pages/options/Options.spec.ts`. Don't "fix" them.
- `tests/globalSetup.ts` — the build check described above.

## Writing a spec

Import `test`, `expect` and the `verify*` battery from `@/tests/harness`; `@playwright/test` is for types only. The standard shape, trimmed from `hideNextButton.spec.ts`:

```ts
import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/myFeature/index.metadata";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType, spaNavigateToRelatedVideo } from "@/src/utils/_tests/navigation";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	test,
	verifyDefaults,
	verifyNavigationPersistence,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence
} from "@/tests/harness";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);

test.describe("myFeature", () => {
	const assertOn = async (page: Page) => {
		// the feature's own DOM or config effect while it is on
	};
	const assertOff = async (page: Page) => {
		// the same observable, absent
	};
	const subject = { assertOff, assertOn };

	for (const pageType of testPages) {
		test(`applies on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "myFeature.enabled");
			await assertOn(page);
		});
		test(`does nothing by default on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});
		test(`persists after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "myFeature", subject);
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "myFeature", subject);
		});
		test(`persists after navigation on ${pageType}`, async ({ page }) => {
			await verifyNavigationPersistence(page, pageType, "myFeature", subject, (navPage) =>
				spaNavigateToRelatedVideo(navPage)
			);
		});
	}

	test(`does nothing on ${nonTargetPage}`, async ({ page }) => {
		await verifyNonTargetSilence(page, nonTargetPage!, "myFeature", subject);
	});
});
```

The battery lives in `tests/harness/lifecycle.ts` (re-exported from `@/tests/harness`), and a new spec is expected to run its subject through it instead of hand-rolling the sequences: `verifyShippedDefaults(featureId)` checks the shipped defaults disable the feature; `verifyDefaults(page, pageType, subject)` loads the page and asserts the off-state observable; `verifyLoadsAtDefaults(page, pageType)` loads at defaults and lets the observation window run while the harness asserts no extension errors; `verifyReloadPersistence(page, pageType, featureId, subject)` enables, observes, full-reloads, observes again; `verifyReEnableCycle(page, pageType, featureId, subject)` enables, observes, disables, observes off, re-enables, observes on; `verifyNavigationPersistence(page, pageType, featureId, subject, navigate)` enables and observes before and after an SPA navigation through the spec's chosen helper; `verifyNonTargetSilence(page, nonTargetPage, featureId, subject)` enables on a page the feature does not target and proves it stays quiet; `verifyPersistenceCycle(page, pageType, subject, navigate)` is the full enable, reload, navigate, disable contract the registry-wide sweep exercises per feature.

Deriving `testPages` and `nonTargetPage` from the feature's own `metadata` is deliberate: when someone changes the feature's `includePages`, the spec's scope follows without anyone editing it.

Toggling features goes through `src/utils/_tests/features.ts` — `enableFeature` / `disableFeature` take a real config path (`"myFeature.enabled"`, `"myFeature.speed"`) and are typed against it, so a wrong key or value is a compile error, not a silent no-op. Load a page with `navigateToPageType(page, pageType, capabilities)` from `src/utils/_tests/navigation.ts`; the fixtures and their capability tags live in `pageFixtures` in the same file, and `pageTypeRecord` in `src/utils/_tests/constants.ts` gives you the page-type names. A test asks for a capability and gets the first fixture that supports it — `navigateToLiveVideo` exists for live pages specifically.

Everything else shared is in `src/utils/_tests/`: assertions (`expectToStay`, feature-button matchers, `expectBodyWithClass`/`expectElementsHidden` for class-toggle features), `messaging`, `pageSetup` (player controls visibility), `dom`, `player`, `locale`, `storage`, `captions`, `fullscreen`, `watchLater`, `options`, and more. They're all small — skim before writing your own.

## What a feature spec should cover

Every feature gets the core battery, adapted to what the feature actually does. In rough order of value:

1. **It applies on each target page.** One test per page type in `testPages`, asserting the feature's own effect — the body class it toggles, the button it adds, the element it hides, the config it writes.
2. **It's off by default.** Same assertion without enabling anything. This catches features that leak into an enabled state on load.
3. **It survives a full reload.** Enable, assert, `page.reload()`, navigate again, assert again. This exercises the whole storage → startup → apply pipeline, which is where regressions actually hide.
4. **It survives disable → re-enable.** The registry requires enable/disable to be idempotent; the spec should prove it. Watch for leftover elements or double-registered listeners, which show up as duplicated buttons.
5. **It does nothing on a non-target page.** Guards the page-dependency wiring — a feature that leaks onto pages it shouldn't touch breaks unrelated tests in confusing ways.

Then, depending on what the feature is:

**Features with a button or menu item** (see `forwardRewindButtons.spec.ts` for all of these):

- The button renders in **every** configured placement — loop over the placements in a `describe`, don't hardcode one.
- Clicking it actually does the thing, with a measurable result (time moved, class toggled, request sent). Assert the effect, not just that a click happened.
- It re-appears after SPA navigation, not just a full reload.
- It works from the feature menu, the fallback placement.
- Changing the placement while enabled re-places cleanly — no duplicates, no ghosts in the old spot.
- Excluded surfaces: live streams, shorts, fullscreen transitions, whatever the feature's contract says. A `describe` for fullscreen transitions if the button's container moves with the player.

**Features with config beyond a switch:**

- Changing the value while enabled updates the behavior live, without a reload. This is the `onConfigChange` path, and it's the one people forget.

**Features that touch user state or the backend** (see `saveToWatchLaterButton.spec.ts`):

- Assert both sides. The backend effect (Innertube response state, icon flip, accessible name) and the user-visible feedback (snackbar, tooltip, error path). Either side can regress alone — we've had status-200 responses with no toast reach the DOM.

**Page-dependency features** (ones that behave differently per page):

- Assert the per-page difference explicitly on both sides, e.g. works on watch *and* does the shorts-specific thing on shorts.

You don't need all of it on day one. The core battery (1–5) is the minimum for a feature to be considered covered; the rest earn their keep as the feature grows or when a bug shows a gap.

## Rules of thumb

- The page is YouTube's real DOM and it changes; assert on what the extension owns (its own elements, config effects) and inject your own fixture DOM (`page.evaluate` with a known id) when the page can't be guaranteed to provide a subject. `removeRedirect.spec.ts` is the template for this.
- Config writes from tests are async all the way through. The helpers wait for the `yte-config-processing` signal on `<html>` plus a settle; don't reinvent them with flat sleeps.
- Product-side state writes are also async (speed changes, storage, observers). Use `expect.poll` rather than reading state synchronously right after an action.
- Features attach listeners to `document`, some in the capture phase, so any stray click in a test can trigger something. Keep interactions minimal and always disable the feature at the end of a test.
- User-visible strings come from the locales; assert them with the locale helpers (`localeText`) so a wording change doesn't break tests, and so locale coverage comes for free.
- When a test fails on a real page, it's often YouTube changing, not the extension. Before fixing product code, rerun the test alone with `--workers=1` — a failure that only exists under full-suite load is a throttle or timing problem, not a regression.

## Quarantine and flaky tests

Some tests are quarantined or on a watch list, and the conventions for both are:

**Solo lane.** `playlistManagementButtons.spec.ts:420` (the save-to-Watch-Later test) times out inside the suite because sibling specs rewrite the same account's Watch Later playlist while it polls. It skips itself unless `YTE_SOLO_LANE` is set, so it runs solo after the suite:

```
YTE_SOLO_LANE=1 pnpm exec playwright test src/features/__tests__/playlistManagementButtons.spec.ts:420 --project=chromium
```

The server-writing `saveToWatchLaterButton.spec.ts` tests (the actions-row toggle, the fallback-client round trip, the already-in-Watch-Later membership read and the home-feed card save) carry the same guard for the same reason — parallel same-account writes starve their icon and membership polls. The guarded tests write the same list to each other as well, so the solo run serializes the file through the config's `PLAYWRIGHT_WORKERS` knob instead of letting the four writers race across workers. After the suite:

```
PLAYWRIGHT_WORKERS=1 YTE_SOLO_LANE=1 pnpm exec playwright test src/features/__tests__/saveToWatchLaterButton.spec.ts --project=chromium
```

Solo means alone in the invocation: batching it with other specs that write the same account's playlists reproduces the failure.

**Flaky rotation watch list.** Failures in these get rerun alone with `--workers=1` before being treated as regressions (line numbers refer to this tree and drift; the test names are the anchor; all re-verified 2026-12-22 when the 2026-10-30 ledger was folded in):

- `automaticallyDisableAmbientMode.spec.ts:408`, "should turn ambient mode off again after a full page reload": shorts menu-button selector under load; failed once 10-15, passed targeted
- `automaticallyDisableAmbientMode.spec.ts:434`, "should leave the sheet closed and the popups usable after acting": same shorts selector family; failed once 10-15, passed targeted
- `automaticallyDisableAutoPlay.spec.ts:109`, "persists disable after full page reload": older watch item, clean at the 10-30 runs
- `everyFeature.spec.ts:209`, the live enable/disable sweep: accepted residual (instrumented 10-17; page-scheduling starvation under load, no fix planned)
- `everyFeature.spec.ts:253`, the stripped-page sweep: the hard-failure watch, a 240-second timeout in the live-sweep family; the live-stripped case failed once 10-30 (starvation class), watch for a second occurrence before triaging
- `hideEndscreenRecommendedVideos.spec.ts:111`, "hides endscreen recommended videos on": one-retry survivor; load flake at the 10-30 coverage run (3/3 targeted reruns)
- `hideLiveStreamChat.spec.ts:175`, "removes the hide when SPA-navigating from a live stream to a VOD": live hunt budget; failed once 10-15, passed targeted
- `hidePaidPromotionBanner.spec.ts:69`, "removes the hide on in-page navigation away from watch and restores it on return": 10-15 flaky band, one-retry survivor
- `hidePlaylistRecommendationsFromHomePage.spec.ts:60`, "hides playlist recommendations on": 10-15 flaky band, one-retry survivor
- `hidePlaylistRecommendationsFromHomePage.spec.ts:133`, "drops the hide class when SPA navigating off home and restores it on return": one-retry survivor
- `hidePosts.spec.ts:97`, "drops the hide class when SPA navigating off home and restores it on return": 10-15 flaky band, one-retry survivor
- `hideSidebarRecommendedVideos.spec.ts:70`, "re-applies after disable then re-enable": 10-15 flaky band, one-retry survivor
- `maximizePlayerButton.spec.ts:397`, "keeps the cued thumbnail overlay above the maximized video on watch": older watch item, clean at the 10-30 runs
- `miniPlayer.spec.ts:164`, "should create sentinel element after navigation": fixed structurally 10-15; if it returns, check the error-watcher reload path and YouTube 429s first
- `pauseBackgroundPlayers.spec.ts:60`, the live pause test: `expectPlayerState` timeouts on live pages under load; failed once solo as flaky and once in the full suite
- `playbackSpeedBoostGesture.spec.ts:123`, "dragging right boosts the speed and releasing reverts it": load flake at the 10-30 coverage run (3/3 targeted reruns)
- `playerQuality.spec.ts:252`, "restores quality setting after disable on watch": 10-15 flaky band; green with its own guard since the 10-27 retry-seam fix
- `playlistManagementButtons.spec.ts:349`, "remove all watched videos button removes the fully watched videos from Watch Later": known non-churn (Innertube history propagation delay), not actionable
- `saveToWatchLaterButton.spec.ts:391`, "save button should be removed when navigating in-page to a non-target page": one-retry survivor
- `saveToWatchLaterButton.spec.ts:561`, "actions row button shows the saved state for a video already in Watch Later": one-retry survivor; membership poll starved by same-account writes (solo-lane guarded)
- `saveToWatchLaterButton.spec.ts:709`, "card save button is placed in the lockup menu wrapper and keeps that wrapper visible": 10-15 flaky band, one-retry survivor (its anchor read :546 at that date)
- `scrollWheelVolumeControl.spec.ts:329`, "keeps adjusting the volume after moving to the next short": shorts next-video; flaked 10-29, retried-passed
- `shareShortener.spec.ts:98`, "should remove share params when enabled on": 10-15 flaky band (watch and search), one-retry survivor
- `shareShortener.spec.ts:154`, "should clean the share URL after in-page navigation from search to watch": flaked 10-29, retried-passed
- `shortsAutoScroll.spec.ts:141`, "should keep auto-scrolling on the next short after an advance": older watch item, clean at the 10-30 runs
- `timestampPeek.spec.ts:282`, "should seek to timestamp when clicking the preview overlay on a comment timestamp": older watch item, clean at the 10-30 runs
- `timestampPeek.spec.ts:433`, "should keep the preview time when the timestamp link itself is clicked on watch": 10-15 flaky band, one-retry survivor

Resolved and off this list: the PM:388 save-to-Watch-Later interference handled by the solo lane above, and the 2026-10-30 `test_setConfigValue` merge warning (stale: the handler exists in `src/types/messages.ts` and `windowMessageDispatcher.ts`).

A failure that only shows up under full-suite load is load, not a regression: rerun it alone first.
