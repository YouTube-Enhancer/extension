import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * The main player video's paused flag, or null while the page has no player
 * video yet. Probed element: `#movie_player .html5-main-video` (the spec's
 * read; the feature pauses this same element on enable).
 */
async function mainVideoPaused(page: Page): Promise<boolean | null> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("#movie_player .html5-main-video");
		return video ? video.paused : null;
	});
}

/** Keeps the control bar on camera (pointer rests on the chrome itself). */
async function showControls(page: Page): Promise<void> {
	const bar = page.locator(".ytp-chrome-bottom");
	const box = await bar.boundingBox().catch(() => null);
	if (box && box.height > 0) {
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
		await page.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2, { steps: 4 });
	}
}

/**
 * Pause videos until clicked: the harness opens on a playing video, the
 * enable freezes it in place (the feature's onEnable pauses an already
 * playing video), and only a real click on the player's own play button
 * approves playback again. Gates are the main video's `paused` flag on
 * both sides of the click, so a stuck-paused or never-paused run fails.
 */
export const pauseUntilClick: DemoScenario = {
	caption: "Pause videos until clicked",
	featureId: "pauseUntilClick",
	id: "pauseUntilClick",
	pageType: "watch",
	run: async (page) => {
		// Pre-gate: the video is genuinely playing before the enable.
		await expect.poll(() => mainVideoPaused(page), { timeout: 10_000 }).toBe(false);
		await showControls(page);
		await showCaption(page, "The video plays on its own here");
		await page.waitForTimeout(2000);

		// The enable is the freeze; narration rides through it.
		await showCaption(page, "Turn it on and playback holds still");
		await enableFeature(page, "pauseUntilClick.enabled");
		await expect.poll(() => mainVideoPaused(page), { timeout: 10_000 }).toBe(true);

		// Dwell on the frozen frame so the held pause reads on camera.
		await page.waitForTimeout(2500);

		// The click that approves playback: the player's own play button.
		await hideCaption(page);
		await showControls(page);
		await showCaption(page, "Click play and the video resumes");
		await page.locator("#movie_player button.ytp-play-button").click();
		await expect.poll(() => mainVideoPaused(page), { timeout: 3_000 }).toBe(false);

		// Trailing beat: the resumed playback holds on camera.
		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	siteKey: "pause-videos-until-clicked"
};
