import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/showControlsWhileScrubbing/index.metadata";
import { expectBodyWithClass, expectBodyWithoutClass } from "@/src/utils/_tests/assertions";
import { hasAuthState } from "@/src/utils/_tests/auth";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import { spaNavigateBack, spaNavigateToHome } from "@/src/utils/_tests/navigation";
import {
	loginRequiredPages,
	resolveNonTargetPage,
	resolvePageTypes
} from "@/src/utils/_tests/utils";
import {
	enterPage,
	expect,
	test,
	verifyDefaults,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence,
	verifyShippedDefaults
} from "@/tests/harness";

// Both values mirror index.css; the factory derives the class from the feature id.
const bodyClass = "yte-show-controls-while-scrubbing";
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const { home, watch } = pageTypeRecord;

type ScrubState = {
	/** Computed opacity of `.ytp-chrome-bottom`; null when the chrome container is absent. */
	chromeOpacity: null | string;
	/** Whether `#movie_player` carries YouTube's `seeking-mode` class (an active scrub). */
	seekingMode: boolean;
};

/**
 * Grabs the timeline like a viewer would: a stepped approach (a teleport produces no hover
 * state), a real press, and a couple of pixels of drag, because the probe showed it is the
 * mousedown-drag that engages `seeking-mode`, and a genuine scrub has to be engaged for the
 * assertions below to mean anything. Leaves the button held and waits 200ms so the caller reads
 * the opacity at a fixed point in YouTube's fade.
 */
async function grabProgressBar(page: Page): Promise<void> {
	const box = await page.locator(".ytp-progress-bar").boundingBox();
	if (!box) throw new Error("the progress bar has no box to grab");
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await page.mouse.move(x, y, { steps: 5 });
	await page.mouse.down();
	await page.mouse.move(x + 4, y, { steps: 2 });
	await page.waitForTimeout(200);
}

/**
 * Drives the player into the exact state the issue reports: a playing video whose controls have
 * autohidden, with the pointer parked away from the player so YouTube's idle timer stays
 * satisfied. An ad is waited out first because ads hold the chrome visible and would make every
 * opacity reading below meaningless (same wait videoHistory.spec.ts uses).
 */
async function reachAutohiddenPlayingState(page: Page): Promise<void> {
	await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
	// Reveal the controls first so the play button can be reached, then start playback:
	// YouTube only autohides while the video is actually playing.
	const playerBox = await page.locator("#movie_player").boundingBox();
	if (playerBox) {
		await page.mouse.move(playerBox.x + playerBox.width / 2, playerBox.y + playerBox.height / 2, {
			steps: 4
		});
	}
	await page.waitForTimeout(300);
	const paused = await page.evaluate(
		() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? true
	);
	if (paused) await page.locator("button.ytp-play-button").click();
	// Park the pointer off the player (the masthead corner), then wait out YouTube's own autohide.
	await page.mouse.move(5, 5);
	await expect
		.poll(
			() =>
				page.evaluate(() => {
					const player = document.getElementById("movie_player");
					const chrome = document.querySelector(".ytp-chrome-bottom");
					if (!player || !chrome) return false;
					return (
						player.classList.contains("ytp-autohide") &&
						Number(getComputedStyle(chrome).opacity) < 0.05
					);
				}),
			{ timeout: 8000 }
		)
		.toBe(true);
}

async function readScrubState(page: Page): Promise<ScrubState> {
	return page.evaluate(() => {
		const chrome = document.querySelector(".ytp-chrome-bottom");
		const player = document.getElementById("movie_player");
		return {
			chromeOpacity: chrome ? getComputedStyle(chrome).opacity : null,
			seekingMode: player?.classList.contains("seeking-mode") ?? false
		};
	});
}

/** Releases the held button so no later interaction inherits a stuck scrub. */
async function releaseProgressBar(page: Page): Promise<void> {
	await page.mouse.up();
}

test.describe("showControlsWhileScrubbing", () => {
	const assertOn = (page: Page) => expectBodyWithClass(page, bodyClass, { timeout: 15000 });
	const assertOff = (page: Page) => expectBodyWithoutClass(page, bodyClass, { timeout: 15000 });
	const subject = { assertOff, assertOn };

	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults("showControlsWhileScrubbing");
	});

	for (const pageType of testPages) {
		test(`applies the body class on ${pageType}`, async ({ page }) => {
			await enterPage(page, pageType);
			await enableFeature(page, "showControlsWhileScrubbing.enabled");
			await assertOn(page);
		});
		test(`applies nothing at its defaults on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});
		test(`persists after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "showControlsWhileScrubbing", subject);
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "showControlsWhileScrubbing", subject);
		});
	}

	// The behavior gates. Each one can fail without the feature: the OFF case proves YouTube
	// really does leave the chrome hidden through a scrub, the ON case proves the CSS forces it
	// back, and the seeking-mode reading proves a real scrub was engaged rather than a hover.
	test(`leaves the chrome hidden while dragging the timeline by default on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await reachAutohiddenPlayingState(page);
		await grabProgressBar(page);
		const { chromeOpacity, seekingMode } = await readScrubState(page);
		await releaseProgressBar(page);
		expect(seekingMode, "a real scrub must be engaged for this reading to mean anything").toBe(
			true
		);
		expect(chromeOpacity, "the chrome container must exist to be measured").not.toBeNull();
		// Probe (issue #1534, December 2026): autohidden op0 -> down+0.3s op0 -> drag+1s visible.
		// YouTube only starts its ~1s fade-in after the grab, so 200ms in the chrome is still
		// hidden; anything at or above 1 here means the feature's CSS leaked into the defaults.
		expect(Number(chromeOpacity)).toBeLessThan(1);
	});

	test(`forces the chrome visible while dragging the timeline when enabled on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await assertOn(page);
		await reachAutohiddenPlayingState(page);
		await grabProgressBar(page);
		const { chromeOpacity, seekingMode } = await readScrubState(page);
		await releaseProgressBar(page);
		expect(seekingMode, "a real scrub must be engaged for this reading to mean anything").toBe(
			true
		);
		// Same probe point as the default-off case above: stock YouTube is still at opacity 0
		// down+200ms, so exactly "1" can only come from the feature's !important rule.
		expect(chromeOpacity).toBe("1");
	});

	// The includePages gate re-evaluates on yt-navigate hooks: leaving watch drops the class,
	// returning restores it, no document load either way.
	test(`keeps the body class across SPA navigation on ${watch}`, async ({ page }) => {
		test.skip(
			!hasAuthState() && loginRequiredPages.includes(home),
			`the in-page hop lands on ${home}, which requires login`
		);
		await enterPage(page, watch);
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await assertOn(page);
		await spaNavigateToHome(page);
		await assertOff(page);
		await spaNavigateBack(page, watch);
		await assertOn(page);
	});

	test("raises no errors on a non-target page", async ({ page }) => {
		test.skip(nonTargetPage === undefined, "every page type belongs to this feature");
		// Home (chosen over the derived channel_home because it is the hop the SPA test above
		// lands on) is login-required, so the same guard the other home hops carry applies.
		test.skip(!hasAuthState() && loginRequiredPages.includes(home), `${home} requires login`);
		await verifyNonTargetSilence(page, home, "showControlsWhileScrubbing", subject);
	});
});
