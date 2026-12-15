import type { Page } from "@playwright/test";

import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

/** Current playhead position. */
function readCurrentTime(page: Page): Promise<number> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>(".html5-main-video");
		return video ? video.currentTime : -1;
	});
}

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
 * Forward/rewind buttons: buttons appear in the controls,
 * a real click on Forward seeks by the configured step. The gate demands
 * ~8 s of movement — natural playback drift over the poll is ~1 s, so only
 * an actual seek passes.
 */
export const forwardRewindButtons: FeatureDemo<"forwardRewindButtons"> = {
	base: {
		caption: "Forward / rewind buttons",
		id: "forwardRewindButtons",
		pageType: "watch",
		run: async (page) => {
			await setOption(page, "forwardRewindButtons.button.placement", placementRecord.left);
			await setOption(page, "forwardRewindButtons.time", 10);
			await enableFeature(page, "forwardRewindButtons.button.enabled");

			// Narrate setup while the button attaches.
			await showCaption(page, "Forward button shows up in the control bar");
			await ensurePlayerControlsVisible(page, "watch");
			await expectFeatureButtonToBeTruthy(page, "yte-feature-forwardButton-button");
			const button = page.locator("#yte-feature-forwardButton-button");
			const box = await button.boundingBox();
			if (!box) throw new Error("forward button has no bounding box");

			// Dwell so the caption is readable before the pointer takes over.
			await page.waitForTimeout(2200);
			// Caption off before the pointer works the control bar.
			await hideCaption(page);
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
			await page.waitForTimeout(900);

			const before = await readTime(page);
			if (before === null) throw new Error("no <video> element to seek");

			await page.mouse.down();
			await page.waitForTimeout(140);
			await page.mouse.up();

			// The seek lands with the click; caption up while the gate runs.
			await showCaption(page, "Watch the progress bar jump 10 seconds");
			await expect.poll(() => readTime(page), { timeout: 5_000 }).toBeGreaterThan(before + 8);

			await page.waitForTimeout(2200);
			await hideCaption(page);
		},
		siteKey: "forward-rewind-buttons"
	},
	featureId: "forwardRewindButtons",
	settings: {
		"forwardRewindButtons.time": {
			caption: "Forward/rewind step",
			id: "forwardRewindTime",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "forwardRewindButtons.button.placement", placementRecord.left);
				await setOption(page, "forwardRewindButtons.time", 20);
				await enableFeature(page, "forwardRewindButtons.button.enabled");

				// Narrate the step change while the button attaches.
				await showCaption(page, "The forward step is set to 20 seconds");
				// The button lives in YouTube's controls, which hide on idle;
				// reveal them so the attach assertion is deterministic instead
				// of racing the page-load controls window.
				await ensurePlayerControlsVisible(page, "watch");
				const button = page.locator("#yte-feature-forwardButton-button");
				await expect(button).toBeVisible({ timeout: 15_000 });
				const before = await readCurrentTime(page);
				await page.waitForTimeout(2200);

				// Caption off before the click drives the pointer to the button.
				await hideCaption(page);
				// The caption dwell idles the pointer and YouTube hides the
				// controls on idle; Playwright's click waits for visibility
				// before it will move the mouse at all, so reveal them first.
				await ensurePlayerControlsVisible(page, "watch");
				await page.waitForTimeout(300);
				await button.click();

				// The seek lands with the click; caption up while the gate runs.
				await showCaption(page, "Watch the progress bar jump 20 seconds");
				// Exact delta: the default5 s step could never land here.
				await expect
					.poll(() => readCurrentTime(page), { timeout: 8_000 })
					.toBeGreaterThanOrEqual(before + 20 - 1.5);

				await page.waitForTimeout(4000);
				await hideCaption(page);
			},
			siteKey: "forward-rewind-time"
		}
	}
};
