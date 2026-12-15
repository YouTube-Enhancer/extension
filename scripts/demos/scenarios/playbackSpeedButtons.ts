import type { Page } from "@playwright/test";

import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { getCurrentSpeed } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

/** Current playback rate of the main video. */
function readRate(page: Page): Promise<number> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
		return video ? video.playbackRate : -1;
	});
}

/**
 * Playback speed buttons: the +/− buttons appear in the
 * controls, a real click on + raises the rate by the configured step.
 * Gate compares against the rate read BEFORE the click, so it holds even
 * if the profile starts somewhere other than 1×.
 */
export const playbackSpeedButtons: FeatureDemo<"playbackSpeedButtons"> = {
	base: {
		caption: "Playback speed buttons",
		id: "playbackSpeedButtons",
		pageType: "watch",
		run: async (page) => {
			await showCaption(page, "Each click steps the speed by 0.25x");
			await setOption(page, "playbackSpeedButtons.button.placement", placementRecord.left);
			await setOption(page, "playbackSpeedButtons.speed", 0.25);
			await enableFeature(page, "playbackSpeedButtons.button.enabled");

			await ensurePlayerControlsVisible(page, "watch");
			await expectFeatureButtonToBeTruthy(page, "yte-feature-increasePlaybackSpeedButton-button");
			const button = page.locator("#yte-feature-increasePlaybackSpeedButton-button");
			const box = await button.boundingBox();
			if (!box) throw new Error("increase-speed button has no bounding box");

			// Dwell so the step narration reads before the pointer moves.
			await page.waitForTimeout(2000);

			// Caption off before the pointer reaches the control bar.
			await hideCaption(page);
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
			await page.waitForTimeout(900);

			const before = await getCurrentSpeed(page, "watch");

			await page.mouse.down();
			await page.waitForTimeout(140);
			await page.mouse.up();
			await showCaption(page, "One click increases playback speed by 0.25x");

			await expect
				.poll(() => getCurrentSpeed(page, "watch"), { timeout: 10_000 })
				.toBeGreaterThan(before ?? 1);

			// Trailing beat: pad past the 4 s floor.
			await page.waitForTimeout(2600);
			await hideCaption(page);
		},
		siteKey: "playback-speed-buttons"
	},
	featureId: "playbackSpeedButtons",
	settings: {
		"playbackSpeedButtons.speed": {
			caption: "Speed buttons step",
			id: "playbackButtonsSpeed",
			pageType: "watch",
			run: async (page) => {
				await showCaption(page, "Each click steps the speed by 0.5x");
				await setOption(page, "playbackSpeedButtons.button.placement", placementRecord.left);
				await setOption(page, "playbackSpeedButtons.speed", 0.5);
				await enableFeature(page, "playbackSpeedButtons.button.enabled");

				// The buttons live in the control bar — keep it on camera.
				await ensurePlayerControlsVisible(page, "watch");
				const button = page.locator("#yte-feature-increasePlaybackSpeedButton-button");
				await expect(button).toBeVisible({ timeout: 15_000 });
				const baseline = await readRate(page);
				await page.waitForTimeout(2000);

				// Caption off before the click lands on the control bar.
				await hideCaption(page);
				await button.click();
				await showCaption(page, "One click increases playback speed by 0.5x");

				// Exactly the configured step — the default0.25 could never land here.
				await expect.poll(() => readRate(page), { timeout: 5_000 }).toBeCloseTo(baseline + 0.5, 2);

				await page.waitForTimeout(3000);
				await hideCaption(page);
			},
			siteKey: "playback-buttons-speed"
		}
	}
};
