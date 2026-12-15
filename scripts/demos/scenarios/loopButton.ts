import type { Page } from "@playwright/test";

import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/** Current playhead position, or null when there is no video element. */
async function readTime(page: Page): Promise<null | number> {
	return await page.evaluate(() => {
		const video =
			document.querySelector<HTMLVideoElement>("#movie_player video") ??
			document.querySelector<HTMLVideoElement>("video");
		return video ? video.currentTime : null;
	});
}

/**
 * Loop button: the loop state itself has no on-camera
 * tell until the video reaches its end, so the demo seeks to 3 s before
 * the end first — with loop on, the playhead wraps back to the start
 * (visible jump); without it, the video parks at the tail and the gate
 * times out. The seek is staged (invisible, like a navigation); the click
 * is a real pointer press.
 */
export const loopButton: DemoScenario = {
	caption: "Loop button",
	featureId: "loopButton",
	id: "loopButton",
	pageType: "watch",
	run: async (page) => {
		// Narration: setup while the config writes land.
		await showCaption(page, "A loop button shows up in the player controls");
		// Dwell: the setup gates run fast, so the caption needs a fixed beat
		// of its own before it clears for the pointer work.
		await page.waitForTimeout(2000);
		await setOption(page, "loopButton.button.placement", placementRecord.left);
		await enableFeature(page, "loopButton.button.enabled");

		await ensurePlayerControlsVisible(page, "watch");
		await expectFeatureButtonToBeTruthy(page, "yte-feature-loopButton-button");
		const button = page.locator("#yte-feature-loopButton-button");
		const box = await button.boundingBox();
		if (!box) throw new Error("loop button has no bounding box");

		// Clear the caption before the pointer reaches into the controls.
		await hideCaption(page);
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await page.waitForTimeout(900);

		// Stage the end-approach: 3 s of runway before the wrap.
		const duration = await page.evaluate(() => {
			const video =
				document.querySelector<HTMLVideoElement>("#movie_player video") ??
				document.querySelector<HTMLVideoElement>("video");
			if (!video || !video.duration) return null;
			video.currentTime = video.duration - 3;
			return video.duration;
		});
		if (duration === null) throw new Error("video has no duration to seek against");

		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();

		// Loop is on; the wrap at the video's end is the thing to watch.
		await showCaption(page, "With loop on, the video starts over at the end");

		// Gate: the playhead wrapped. Without loop the video ends and parks
		// near `duration`, so only a restart passes.
		await expect.poll(() => readTime(page), { timeout: 12_000 }).toBeLessThan(duration - 20);

		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	siteKey: "loop-button"
};
