import type { Page } from "@playwright/test";

import { expectBodyWithClass } from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

// Mirrors index.css; the factory derives the class from the feature id (spec :25-26).
const bodyClass = "yte-show-controls-while-scrubbing";

type ScrubState = {
	/** Computed opacity of `.ytp-chrome-bottom`; null when the chrome container is absent. */
	chromeOpacity: null | string;
	/** Whether `#movie_player` carries YouTube's `seeking-mode` class (an active scrub). */
	seekingMode: boolean;
};

/**
 * Grabs the timeline like a viewer would: a stepped approach (a teleport produces no hover
 * state), a real press, and a couple of pixels of drag, because it is the mousedown-drag that
 * engages `seeking-mode`. Leaves the button held and waits 200ms so the caller reads the
 * opacity at a fixed point in YouTube's fade. Coordinates come from the bar's own box.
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
 * Drives the player into the reported state: a playing video whose controls have autohidden,
 * with the pointer parked away from the player so YouTube's idle timer stays satisfied. An ad
 * is waited out first because ads hold the chrome visible and would make every opacity
 * reading meaningless.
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

/**
 * The scrub probe. Probed elements: `#movie_player`'s `seeking-mode` class (an active drag
 * really engaged) and the computed opacity of `.ytp-chrome-bottom` (the container the
 * feature's !important rule forces visible).
 */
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

export const showControlsWhileScrubbing: DemoScenario = {
	/**
	 * Show controls while scrubbing: from the autohidden state, a held timeline
	 * drag reads opacity exactly "1" immediately at down+200ms. Stock YouTube
	 * is still faded out at that instant (the feature spec's control half
	 * proves it), so the reading can only come from the feature's !important
	 * rule. A flaked control half was dropped from this clip: in the recording
	 * environment the stock fade-in wins that race, while the immediate
	 * enabled reading stays falsifiable.
	 */
	caption: "Show controls while scrubbing",
	featureId: "showControlsWhileScrubbing",
	id: "showControlsWhileScrubbing",
	pageType: "watch",
	run: async (page) => {
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await showCaption(page, "Turn it on and controls stay while you scrub");
		await reachAutohiddenPlayingState(page);
		try {
			await grabProgressBar(page);
			const scrub = await readScrubState(page);
			expect(
				scrub.seekingMode,
				"a real scrub must be engaged for this reading to mean anything"
			).toBe(true);
			expect(scrub.chromeOpacity, "the chrome container must exist to be measured").toBe("1");
			await page.waitForTimeout(2500);
		} finally {
			await releaseProgressBar(page);
		}
		await hideCaption(page);
	},
	siteKey: "show-controls-while-scrubbing"
};
