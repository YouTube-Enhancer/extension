import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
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

/** The player's speed as a plain number (the helper can report null). */
async function readSpeed(page: Parameters<typeof enableFeature>[0]): Promise<number> {
	const speed = await getCurrentSpeed(page, "watch");
	return speed ?? 0;
}

/** One staged drag across the player (n segments of ~10 px), then release. */
async function stagedDrag(
	page: Page,
	playerBox: { height: number; width: number; x: number; y: number }
): Promise<void> {
	const x = playerBox.x + playerBox.width * 0.5;
	const y = playerBox.y + playerBox.height * 0.5;
	await page.mouse.move(x, y, { steps: 6 });
	await page.mouse.down();
	await page.mouse.move(x + 30, y, { steps: 3 });
	await page.waitForTimeout(350);
}

/**
 * Playback speed boost gesture: a real left-button
 * drag across the player (the spec's gesture — starts at the center, so
 * it never starts on the controls) boosts the speed while held and
 * reverts on release. Gate = speed above the pre-drag baseline during
 * the hold and back to it after (the spec's flaky-watch-list note says
 * to keep the polls robust rather than timing them).
 */
export const playbackSpeedBoostGesture: FeatureDemo<"playbackSpeedBoostGesture"> = {
	base: {
		caption: "Playback speed boost gesture",
		id: "speedBoostGesture",
		pageType: "watch",
		run: async (page) => {
			await showCaption(page, "Drag across the player to boost the speed");
			await enableFeature(page, "playbackSpeedBoostGesture.enabled");
			await page.waitForTimeout(2000);
			const baseline = await readSpeed(page);

			const player = page.locator("#movie_player");
			const box = await player.boundingBox();
			if (!box) throw new Error("no player box");
			const x = box.x + box.width / 2;
			const y = box.y + box.height / 2;

			await page.mouse.move(x, y, { steps: 6 });
			await showCaption(page, "Hold the drag and playback speeds up");
			await page.mouse.down();
			await page.mouse.move(x + 150, y, { steps: 12 });
			// Boosted while held — the sped-up video is the visible beat.
			await expect.poll(() => readSpeed(page), { timeout: 8_000 }).toBeGreaterThan(baseline);
			await page.waitForTimeout(2000);
			await page.mouse.up();
			await showCaption(page, "Let go and it reverts to the old speed");
			// Reverts to the pre-drag speed on release.
			await expect.poll(() => readSpeed(page), { timeout: 8_000 }).toBe(baseline);
			await page.waitForTimeout(2000);
			await hideCaption(page);
		},
		siteKey: "playback-speed-boost-gesture"
	},
	featureId: "playbackSpeedBoostGesture",
	settings: {
		"playbackSpeedBoostGesture.speed": {
			caption: "Gesture speed step",
			id: "gestureSpeedIncrement",
			pageType: "watch",
			run: async (page) => {
				await showCaption(page, "The gesture now steps by 0.5x");
				await setOption(page, "playbackSpeedBoostGesture.speed", 0.5);
				await enableFeature(page, "playbackSpeedBoostGesture.enabled");

				const player = page.locator("#movie_player");
				const playerBox = await player.boundingBox();
				if (!playerBox) throw new Error("player has no bounding box");

				const baseline = await readRate(page);
				await stagedDrag(page, playerBox);
				// The OSD is up mid-drag and the rate climbed by the configured step.
				await expect(page.locator("canvas#yte-osd")).toBeVisible({ timeout: 5_000 });
				await expect.poll(() => readRate(page), { timeout: 5_000 }).toBeGreaterThan(baseline + 1);
				// Dwell on the boosted hold so the step narration can be read.
				await page.waitForTimeout(2000);
				await page.mouse.up();
				await showCaption(page, "Release and the speed returns to normal");
				// Releases revert.
				await expect.poll(() => readRate(page), { timeout: 5_000 }).toBeCloseTo(baseline, 2);

				// Control: the same drag with a tiny step barely moves the rate.
				await setOption(page, "playbackSpeedBoostGesture.speed", 0.1);
				await page.waitForTimeout(2000);
				await showCaption(page, "The same drag barely changes the speed now");
				await stagedDrag(page, playerBox);
				const smallRise = await readRate(page);
				await page.mouse.up();
				expect(smallRise - baseline).toBeLessThan(0.6);

				await page.waitForTimeout(2400);
				await hideCaption(page);
			},
			siteKey: "gesture-speed-increment"
		}
	}
};
