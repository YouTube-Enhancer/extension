import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { freezeAndGetTime, getValueFromYouTubePlayer, seekTo } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { hideCaption, showCaption } from "../captions";

const currentTime = (page: Page) => getValueFromYouTubePlayer(page, "getCurrentTime", "watch");

/**
 * Block number key seeking: pressing 7 first jumps the playhead to
 * roughly 70 percent of the video (YouTube's own behaviour, on camera),
 * then the same key press with the feature on leaves the playhead where
 * it was. Playback is frozen paused so the positions cannot drift while
 * the keys land.
 */
export const blockNumberKeySeeking: DemoScenario = {
	caption: "Block number key seeking",
	featureId: "blockNumberKeySeeking",
	id: "blockNumberKeySeeking",
	pageType: "watch",
	run: async (page) => {
		const duration = Number(await getValueFromYouTubePlayer(page, "getDuration", "watch"));
		if (!Number.isFinite(duration) || duration < 60) {
			throw new Error(`blockNumberKeySeeking: fixture video too short (${String(duration)}s)`);
		}
		await freezeAndGetTime(page, "watch");
		await seekTo(page, 5);
		await expect.poll(() => currentTime(page), { timeout: 10_000 }).toBeLessThan(15);

		await showCaption(page, "Pressing 7 jumps to 70 percent of the video");
		await showActionOverlay(page, "7");
		await page.keyboard.press("7");
		await expect.poll(() => currentTime(page), { timeout: 10_000 }).toBeGreaterThan(duration * 0.6);
		await page.waitForTimeout(1600);
		await hideActionOverlay(page);

		await seekTo(page, 5);
		await expect.poll(() => currentTime(page), { timeout: 10_000 }).toBeLessThan(15);
		await showCaption(page, "With the feature on, 7 does nothing");
		await enableFeature(page, "blockNumberKeySeeking.enabled");
		await showActionOverlay(page, "7");
		await page.keyboard.press("7");
		await page.waitForTimeout(1800);
		await hideActionOverlay(page);
		await expect.poll(() => currentTime(page), { timeout: 10_000 }).toBeLessThan(duration * 0.2);

		await page.waitForTimeout(1200);
		await hideCaption(page);
	},
	siteKey: "block-number-key-seeking"
};
