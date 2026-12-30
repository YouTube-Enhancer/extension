import type { Page } from "@playwright/test";

import {
	expectFeatureButtonToBeFalsy,
	expectFeatureButtonToBeTruthy
} from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { getCurrentSpeed, setValueOnYouTubePlayer } from "@/src/utils/_tests/player";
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
 * controls, a real click on + raises the rate by the configured step,
 * and the reset button between them sends it back to 1x.
 * Gate compares against the rate read BEFORE the click, so it holds even
 * if the profile starts somewhere other than 1×; the reset gate targets
 * 1x because playerSpeed is pinned off (getResetSpeedTarget).
 */
export const playbackSpeedButtons: FeatureDemo<"playbackSpeedButtons"> = {
	base: {
		audio: true,
		caption: "Playback speed buttons",
		id: "playbackSpeedButtons",
		pageType: "watch",
		run: async (page) => {
			await showCaption(page, "Each click steps the speed by 0.25x");
			await setOption(page, "playbackSpeedButtons.button.placement", placementRecord.left);
			await setOption(page, "playbackSpeedButtons.speed", 0.25);
			// Pinned with the other config: the reset button has to be there, and
			// playerSpeed off is what makes its target 1x (getResetSpeedTarget).
			await setOption(page, "playbackSpeedButtons.resetButton.enabled", true);
			await disableFeature(page, "playerSpeed.enabled");
			await enableFeature(page, "playbackSpeedButtons.button.enabled");
			// A known 1x start: the reset beat at the end only proves something once
			// the increase click has moved the rate off the reset's target.
			await setValueOnYouTubePlayer(page, "watch", "setPlaybackRate", 1);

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

			// Read beat: the increase narration needs its 2 s window.
			await page.waitForTimeout(2600);
			await hideCaption(page);

			// Reset beat: the reset button sits between the speed buttons, so the
			// pointer only steps sideways along the control bar.
			await ensurePlayerControlsVisible(page, "watch");
			await expectFeatureButtonToBeTruthy(page, "yte-feature-resetPlaybackSpeedButton-button");
			const reset = page.locator("#yte-feature-resetPlaybackSpeedButton-button");
			const resetBox = await reset.boundingBox();
			if (!resetBox) throw new Error("reset-speed button has no bounding box");
			await page.mouse.move(resetBox.x + resetBox.width / 2, resetBox.y + resetBox.height / 2, {
				steps: 12
			});
			await page.waitForTimeout(900);

			await page.mouse.down();
			await page.waitForTimeout(140);
			await page.mouse.up();
			await showCaption(page, "One click resets the playback speed to 1x");

			// Sanity gate: playerSpeed is pinned off, so the reset target is 1x.
			await expect.poll(() => readRate(page), { timeout: 10_000 }).toBeCloseTo(1, 2);

			// Trailing beat: pad past the 4 s floor.
			await page.waitForTimeout(2600);
			await hideCaption(page);
		},
		siteKey: "playback-speed-buttons"
	},
	featureId: "playbackSpeedButtons",
	settings: {
		"playbackSpeedButtons.resetButton.enabled": {
			audio: true,
			caption: "Reset speed button",
			id: "playbackResetButton",
			pageType: "watch",
			run: async (page) => {
				await showCaption(page, "Speed buttons show while the reset button stays hidden");
				await setOption(page, "playbackSpeedButtons.button.placement", placementRecord.left);
				await setOption(page, "playbackSpeedButtons.speed", 0.25);
				await setOption(page, "playbackSpeedButtons.resetButton.enabled", false);
				// Pinned with the rest: playerSpeed off is what makes the reset
				// target 1x (getResetSpeedTarget).
				await disableFeature(page, "playerSpeed.enabled");
				await enableFeature(page, "playbackSpeedButtons.button.enabled");
				// A known 1x start: the reset at the end only proves something if the
				// click below first moved the rate off the reset's target.
				await setValueOnYouTubePlayer(page, "watch", "setPlaybackRate", 1);

				// The buttons live in the control bar, so keep it on camera.
				await ensurePlayerControlsVisible(page, "watch");
				// The speed buttons being there is what makes "no reset button"
				// mean the setting, not a player whose controls never rendered.
				await expectFeatureButtonToBeTruthy(page, "yte-feature-increasePlaybackSpeedButton-button");
				// Dwell so the opening narration can be read.
				await page.waitForTimeout(2000);
				await expectFeatureButtonToBeFalsy(page, "yte-feature-resetPlaybackSpeedButton-button");

				await showCaption(page, "Turn the setting on and the reset button appears");
				await setOption(page, "playbackSpeedButtons.resetButton.enabled", true);
				await expectFeatureButtonToBeTruthy(page, "yte-feature-resetPlaybackSpeedButton-button");
				// Read beat: the reveal narration needs its 2 s window.
				await page.waitForTimeout(2000);

				// Caption off before the pointer reaches the control bar.
				await hideCaption(page);
				// The rate has to leave 1x first: a reset from 1x is a no-op.
				await ensurePlayerControlsVisible(page, "watch");
				const increase = page.locator("#yte-feature-increasePlaybackSpeedButton-button");
				const increaseBox = await increase.boundingBox();
				if (!increaseBox) throw new Error("increase-speed button has no bounding box");
				// The reset click below is a no-op unless the rate has first left its
				// starting value, so that value is read here, before the click.
				const before = await readRate(page);
				await page.mouse.move(
					increaseBox.x + increaseBox.width / 2,
					increaseBox.y + increaseBox.height / 2,
					{ steps: 12 }
				);
				await page.waitForTimeout(900);

				await page.mouse.down();
				await page.waitForTimeout(140);
				await page.mouse.up();
				await showCaption(page, "One click lifts the speed one step");
				await expect.poll(() => readRate(page), { timeout: 10_000 }).toBeGreaterThan(before);
				// Read beat: the step narration needs its 2 s window.
				await page.waitForTimeout(2000);
				await hideCaption(page);

				await ensurePlayerControlsVisible(page, "watch");
				const reset = page.locator("#yte-feature-resetPlaybackSpeedButton-button");
				const resetBox = await reset.boundingBox();
				if (!resetBox) throw new Error("reset-speed button has no bounding box");
				await page.mouse.move(resetBox.x + resetBox.width / 2, resetBox.y + resetBox.height / 2, {
					steps: 12
				});
				await page.waitForTimeout(900);

				await page.mouse.down();
				await page.waitForTimeout(140);
				await page.mouse.up();
				await showCaption(page, "One click sends the speed back to 1x");

				// Sanity gate: the setting's own button really resets the rate.
				await expect.poll(() => readRate(page), { timeout: 10_000 }).toBeCloseTo(1, 2);

				// Trailing beat: pad past the 4 s floor.
				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "reset-speed-button"
		},
		"playbackSpeedButtons.speed": {
			audio: true,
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
