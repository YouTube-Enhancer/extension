import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { hideCaption, showCaption } from "../captions";

const PLAY_BUTTON_SELECTOR = ".ytp-play-button";
const VIDEO_SELECTOR = "video.html5-main-video";

/** Blurs whatever the page has focused, so the next seek's focus move is attributable. */
async function blurActiveElement(page: Page): Promise<void> {
	await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

/**
 * Seeks to a different position and resolves only once the video has
 * fired `seeked` — the event the feature's listener hangs on (spec
 * copy). The seek is programmatic, so the player never moves focus on
 * its own: whatever focus does afterwards is the feature, or its absence.
 */
async function seekSomewhere(page: Page): Promise<void> {
	await page.waitForFunction(
		(selector) => {
			const video = document.querySelector<HTMLVideoElement>(selector);
			return video !== null && video.readyState >= 1;
		},
		VIDEO_SELECTOR,
		{ timeout: 15_000 }
	);
	await page.evaluate(async (selector) => {
		const video = document.querySelector<HTMLVideoElement>(selector);
		if (!video) throw new Error("the video element disappeared before the seek");
		await new Promise<void>((resolve, reject) => {
			const timer = window.setTimeout(
				() => reject(new Error("the video never fired seeked")),
				15_000
			);
			video.addEventListener(
				"seeked",
				() => {
					window.clearTimeout(timer);
					resolve();
				},
				{ once: true }
			);
			// Any other position counts; going backwards keeps the seek inside
			// the buffered range so it completes without waiting on the network.
			video.currentTime = video.currentTime > 0.5 ? 0 : 1;
		});
	}, VIDEO_SELECTOR);
}

/**
 * Auto-transfer focus to the play/pause button: with the feature off a
 * seek leaves focus where it was (no ring), with it on the same seek
 * lands focus on the play/pause button — the ring appearing on the
 * button is the visible moment.
 */
export const autoTransferFocus: DemoScenario = {
	caption: "Move focus to play/pause automatically",
	featureId: "autoTransferFocus",
	id: "autoTransferFocus",
	pageType: "watch",
	run: async (page) => {
		// Pre-state: a seek with the feature off must NOT move focus.
		// The seek itself is programmatic — flash it so the audience sees
		// the trigger (maintainer direction: keystroke overlays).
		await showCaption(page, "With it off, seeking leaves focus where it was");
		await showActionOverlay(page, "seek");
		await blurActiveElement(page);
		await seekSomewhere(page);
		await expect(page.locator(PLAY_BUTTON_SELECTOR)).not.toBeFocused();
		await hideActionOverlay(page);
		await page.waitForTimeout(2000);

		await showCaption(page, "Enable it and seeking moves focus to play/pause");
		await enableFeature(page, "autoTransferFocus.enabled");
		await showActionOverlay(page, "seek");
		await blurActiveElement(page);
		await seekSomewhere(page);
		await expect(page.locator(PLAY_BUTTON_SELECTOR)).toBeFocused();
		await hideActionOverlay(page);

		// Functional proof of where focus went: Space on the focused play
		// button toggles playback, flashing the large center play/pause icon.
		const wasPaused = await page.evaluate(
			(selector) => document.querySelector<HTMLVideoElement>(selector)?.paused ?? null,
			VIDEO_SELECTOR
		);
		if (wasPaused === null) throw new Error("autoTransferFocus: no video to toggle");
		await showActionOverlay(page, "Space");
		await page.keyboard.press("Space");
		await expect
			.poll(
				() =>
					page.evaluate(
						(selector) => document.querySelector<HTMLVideoElement>(selector)?.paused ?? null,
						VIDEO_SELECTOR
					),
				{ timeout: 5_000 }
			)
			.toBe(!wasPaused);
		await hideActionOverlay(page);

		// The seek and the gate resolve fast, so give the caption a
		// readable dwell while the focus ring is still the story.
		await page.waitForTimeout(2000);

		// Park on the chrome so the focused button (and its ring) stay up.
		const bar = page.locator(".ytp-chrome-bottom");
		const box = await bar.boundingBox().catch(() => null);
		// Hide before the pointer drops to the bottom chrome.
		await hideCaption(page);
		if (box && box.height > 0) {
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
		}
		await showCaption(page, "Focus lands on the play button");
		await page.waitForTimeout(3400);
		await hideCaption(page);
	},
	siteKey: "auto-transfer-focus-to-play-pause-button"
};
