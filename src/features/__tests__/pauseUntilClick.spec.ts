import type { Page } from "@playwright/test";

import type { PageType } from "@/src/features/_registry/types";

import { hasAuthState } from "@/src/utils/_tests/auth";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import {
	navigateToPageType,
	spaNavigateBack,
	spaNavigateToHome
} from "@/src/utils/_tests/navigation";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { loginRequiredPages } from "@/src/utils/_tests/utils";
import {
	expect,
	test,
	verifyDefaults,
	verifyLoadsAtDefaults,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence,
	verifyShippedDefaults
} from "@/tests/harness";

const { home, watch } = pageTypeRecord;

/**
 * watch only: the feature's observable is the main player, which live shares (a live page is a
 * /watch document), while the live fixture hunt costs up to 120 s per iteration. The probe
 * numbers below are watch-page numbers, so live would assert them against a stream that does
 * not follow the autoplay rule in the first place.
 */
const testPages: PageType[] = ["watch"];

/**
 * Probe ground truth, verified live in the test profile: a watch-page video autoplays about
 * 3.5 s after the player is ready, unmuted (paused=true through t=3000ms, paused=false at
 * t=3500ms and playing from there). Every "stays paused" assertion waits past that window, so
 * a pass can only come from the feature holding the pause, never from a video that simply has
 * not started yet.
 */
const AUTOPLAY_WINDOW_MS = 5000;
/** Baseline for "the video plays on load" with the feature off: the probe starts at ~3.5 s. */
const PLAY_ON_LOAD_TIMEOUT_MS = 6000;
/** A gesture-approved play starts immediately, so the click-through gets half the baseline. */
const APPROVAL_TIMEOUT_MS = 3000;
/** How long the ad test watches for a served ad; pageSetup already drained the pre-roll. */
const AD_WINDOW_MS = 20_000;

/** The ad video's paused flag while an ad is up, or null when no ad is showing. */
async function adVideoPaused(page: Page): Promise<boolean | null> {
	return page.evaluate(() => {
		const player = document.querySelector("#movie_player");
		if (!player?.classList.contains("ad-showing")) return null;
		const video = player.querySelector<HTMLVideoElement>("video");
		return video ? video.paused : null;
	});
}

/**
 * The gesture the feature waits for: a real Playwright click on the player's own play button.
 * It lands as a pointerdown (and a click) inside #movie_player before YouTube starts playback,
 * which is exactly the approval path in index.ts.
 */
async function clickPlayButton(page: Page): Promise<void> {
	await ensurePlayerControlsVisible(page, watch);
	await page.locator("#movie_player button.ytp-play-button").click();
}

/** Waits out the autoplay window, then asserts the main video is held paused. */
async function expectMainVideoPaused(page: Page): Promise<void> {
	await page.waitForTimeout(AUTOPLAY_WINDOW_MS);
	await expect.poll(() => mainVideoPaused(page), { timeout: 15000 }).toBe(true);
}

/** The main player video's paused flag, or null while the page has no player video yet. */
async function mainVideoPaused(page: Page): Promise<boolean | null> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("#movie_player .html5-main-video");
		return video ? video.paused : null;
	});
}

/** Whether the main video is playing, waiting up to `timeout` for playback to start. */
async function waitForMainVideoPlaying(page: Page, timeout: number): Promise<boolean> {
	try {
		await expect.poll(() => mainVideoPaused(page), { timeout }).toBe(false);
		return true;
	} catch {
		return false;
	}
}

/** On-state: past the autoplay window the main video must still be paused. */
const assertOn = expectMainVideoPaused;

/**
 * Off-state: playback runs. On a fresh load that is YouTube's own autoplay (probe: playing by
 * ~3.5 s), which is the default-off behaviour itself. A previous enable can leave the video
 * parked - disable deliberately does not resume what the feature paused - so when autoplay does
 * not arrive inside the baseline window, playback is started from the script instead of by a
 * click: a click would be a player gesture, and a listener a broken disable left behind would
 * approve it and turn this assertion into a pass for the wrong reason. A script play is no
 * gesture, so anything still holding the pause fails here.
 */
async function assertOff(page: Page): Promise<void> {
	if (await waitForMainVideoPlaying(page, PLAY_ON_LOAD_TIMEOUT_MS)) return;
	await page.evaluate(async () => {
		const video = document.querySelector<HTMLVideoElement>("#movie_player .html5-main-video");
		if (!video) return;
		// Muted because only muted playback may be started from a script (no user activation).
		video.muted = true;
		await video.play().catch(() => {});
	});
	await expect.poll(() => mainVideoPaused(page), { timeout: PLAY_ON_LOAD_TIMEOUT_MS }).toBe(false);
}

test.describe("pauseUntilClick", () => {
	const subject = { assertOff, assertOn };

	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults("pauseUntilClick");
	});

	for (const pageType of testPages) {
		test(`loads ${pageType} cleanly at its defaults`, async ({ page }) => {
			await verifyLoadsAtDefaults(page, pageType);
		});

		// The #528 scenario: the setting is already on when a video loads, and the video is what
		// is new. The config write happens on a page outside includePages, where the page gate
		// keeps the feature from arming early, so the watch load that follows arms it from
		// storage through the normal startup pipeline - before the ~3.5 s autoplay can fire.
		test(`holds the video paused on load until the user clicks play on ${pageType}`, async ({
			page
		}) => {
			await navigateToPageType(page, "search");
			await enableFeature(page, "pauseUntilClick.enabled");
			await navigateToPageType(page, pageType);
			await expectMainVideoPaused(page);
			// The gesture approves playback: the same click that a user would make to watch.
			await clickPlayButton(page);
			await expect.poll(() => mainVideoPaused(page), { timeout: APPROVAL_TIMEOUT_MS }).toBe(false);
		});

		test(`plays the video on load by default on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});

		test(`persists after a full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "pauseUntilClick", subject);
		});

		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "pauseUntilClick", subject);
		});
	}

	// #1222: the approval belongs to one video. A new video loaded by an in-page navigation
	// starts paused again, even though the user clicked play on the previous one.
	test(`starts each new video paused after an SPA navigation on ${watch}`, async ({ page }) => {
		test.skip(
			!hasAuthState() && loginRequiredPages.includes(home),
			`the in-page hop lands on ${home}, which requires login`
		);
		await navigateToPageType(page, watch);
		await enableFeature(page, "pauseUntilClick.enabled");
		await expectMainVideoPaused(page);
		await clickPlayButton(page);
		await expect.poll(() => mainVideoPaused(page), { timeout: APPROVAL_TIMEOUT_MS }).toBe(false);
		await spaNavigateToHome(page);
		await spaNavigateBack(page, watch);
		// Waiting past the autoplay window matters here too: onNavigate's reset runs at
		// navigation time, so a reset that never ran shows up as a video that plays during the
		// window, not as an assertion taken before autoplay had its chance.
		await expectMainVideoPaused(page);
	});

	// Ads play in the same #movie_player video element as content (probed), so "nothing plays
	// without a click" covers them: the unapproved play listener pauses an ad exactly like the
	// content video. Ads are served intermittently and pageSetup drains the pre-roll during
	// navigation, so the observation window is bounded and annotated when none arrives; the
	// content-video pause above is asserted either way, which is what makes this test fail
	// without the feature even on a run where no ad is served.
	test(`holds an ad in the main video element paused while unapproved on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "pauseUntilClick.enabled");
		await expectMainVideoPaused(page);
		let adObserved = false;
		const windowEnd = Date.now() + AD_WINDOW_MS;
		while (Date.now() < windowEnd) {
			const paused = await adVideoPaused(page);
			if (paused !== null) {
				adObserved = true;
				expect(paused, "an ad in the main video element must be paused while unapproved").toBe(
					true
				);
			}
			await page.waitForTimeout(500);
		}
		if (!adObserved) {
			test.info().annotations.push({
				description:
					"no ad was served inside the observation window; the same unapproved-play path is covered by the content-video tests",
				type: "note"
			});
		}
	});

	// Home is out of scope by design (muted feed teasers, not a player the user asked for), so
	// the gate is silence: the enable lands without an extension error and nothing on the page
	// reacts. No subject is passed because the playback observable only exists on a player
	// page - assertOff would be asserting against a video that is not there.
	test(`raises no errors on a non-target page (${home})`, async ({ page }) => {
		test.skip(!hasAuthState() && loginRequiredPages.includes(home), `${home} requires login`);
		await verifyNonTargetSilence(page, home, "pauseUntilClick");
	});
});
