import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * These three are transitions, not states (maintainer direction): a
 * screenshot only shows the AFTER, and nobody remembers what the font,
 * the corners, or the time display looked like before — each demo now
 * shows both states in one clip (before → enable → after).
 */

/**
 * Remaining time: no countdown on camera, then the ` (-M:SS)` readout
 * appears in the bar — gate = the spec's selector attached with text
 * matching its regex, bar hovered so the readout is in frame.
 */
export const remainingTime: DemoScenario = {
	caption: "Remaining time",
	featureId: "remainingTime",
	id: "remainingTime",
	pageType: "watch",
	run: async (page) => {
		const remaining = page.locator(
			".ytp-time-display > .ytp-time-wrapper > .ytp-time-contents > span#ytp-time-remaining"
		);
		const remainingText = /^ \(-(\d+(:\d{2}){1,3}|[1-9]\d*)\)$/;
		// Same hover spot in both beats, so the before/after framing matches.
		const hoverProgressBar = async (): Promise<void> => {
			const box = await page
				.locator(".ytp-progress-bar")
				.boundingBox()
				.catch(() => null);
			if (box && box.height > 0) {
				await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
			}
		};
		await showCaption(page, "Only the current time shows in the bar");
		await expect(remaining).not.toBeAttached();
		await page.waitForTimeout(2000);

		// Caption off before the pointer moves onto the control bar.
		await hideCaption(page);
		// Hover the bar so the plain time readout reads on camera for 2 s.
		await hoverProgressBar();
		await page.waitForTimeout(2000);

		await enableFeature(page, "remainingTime.enabled");
		await showCaption(page, "Turn it on and a (-M:SS) countdown appears");
		await expect(remaining).toBeAttached({ timeout: 10_000 });
		await expect.poll(() => remaining.textContent(), { timeout: 10_000 }).toMatch(remainingText);

		// Dwell so the countdown narration can be read.
		await page.waitForTimeout(2000);

		// Caption off before the pointer moves onto the control bar.
		await hideCaption(page);
		// Hover the bar (same spot as the before beat), then park near the
		// time display so the suffix stays in frame for the closing dwell.
		await hoverProgressBar();
		const timeBox = await page
			.locator(".ytp-time-display")
			.boundingBox()
			.catch(() => null);
		if (timeBox && timeBox.height > 0) {
			await page.mouse.move(timeBox.x + timeBox.width / 2, timeBox.y + timeBox.height / 2, {
				steps: 6
			});
		}
		await page.waitForTimeout(2900);
	},
	siteKey: "remaining-time"
};
