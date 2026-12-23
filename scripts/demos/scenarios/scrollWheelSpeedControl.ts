import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

/** Current playback rate of the main video. */
function readRate(page: Page): Promise<number> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
		return video ? video.playbackRate : -1;
	});
}

/** Current playback rate, or null when there is no video element. */
async function readSpeed(page: Page): Promise<null | number> {
	return await page.evaluate(() => {
		const video =
			document.querySelector<HTMLVideoElement>("#movie_player video") ??
			document.querySelector<HTMLVideoElement>("video");
		return video ? video.playbackRate : null;
	});
}

/**
 * Scroll-wheel speed control: the feature is
 * modifier-gated by design, so Ctrl stays held across the gesture (the
 * feature calls `preventScroll` in the capture phase, so Ctrl+wheel does not
 * zoom the page). Audio on — the pitch shift is half the demo. Midpoint gate
 * again: the sequence returns to its starting speed.
 */
export const scrollWheelSpeedControl: FeatureDemo<"scrollWheelSpeedControl"> = {
	base: {
		audio: true,
		caption: "Scroll wheel speed control",
		id: "scrollWheelSpeedControl",
		pageType: "watch",
		run: async (page) => {
			const before = await readSpeed(page);
			if (before === null) throw new Error("no <video> element to scroll over");
			// Config beat: the modifier gate is the thing to understand first.
			await showCaption(page, "Hold Ctrl for the whole gesture");

			const player = await page.locator("#movie_player").boundingBox();
			if (!player) throw new Error("player has no bounding box");
			await page.mouse.move(player.x + player.width * 0.5, player.y + player.height * 0.55, {
				steps: 12
			});
			await page.waitForTimeout(800);

			// Pinned explicitly so the demo never depends on a persisted default.
			await setOption(page, "scrollWheelSpeedControl.modifierKey", "ctrlKey");
			await enableFeature(page, "scrollWheelSpeedControl.enabled");
			await page.waitForTimeout(700);

			await page.keyboard.down("Control");
			await showActionOverlay(page, "Ctrl + Scroll ↑");
			// Three notches up: speed climbs (OSD pulses, pitch rises).
			for (let i = 0; i < 3; i++) {
				await page.mouse.wheel(0, -160);
				await page.waitForTimeout(650);
			}
			// Sanity gate at the midpoint: the feature must have moved the rate.
			await expect.poll(() => readSpeed(page), { timeout: 5_000 }).toBeGreaterThan(before);

			// Three notches back down: the demo ends where it began.
			await showActionOverlay(page, "Ctrl + Scroll ↓");
			for (let i = 0; i < 3; i++) {
				await page.mouse.wheel(0, 160);
				await page.waitForTimeout(650);
			}
			await page.keyboard.up("Control");
			await hideActionOverlay(page);
			await showCaption(page, "Back to the starting speed");
			await page.waitForTimeout(2000);
			await hideCaption(page);
		},
		siteKey: "scroll-wheel-speed-control"
	},
	featureId: "scrollWheelSpeedControl",
	settings: {
		"scrollWheelSpeedControl.steps": {
			caption: "Scroll speed step",
			id: "speedScrollStep",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "scrollWheelSpeedControl.modifierKey", "ctrlKey");
				await setOption(page, "scrollWheelSpeedControl.steps", 0.5);
				await enableFeature(page, "scrollWheelSpeedControl.enabled");
				// Config beat: the step setting is what this clip proves.
				await showCaption(page, "Each notch adds 0.5x to the speed");

				const baseline = await readRate(page);
				await page.waitForTimeout(2000);

				// One notch (100 px normalized), modifier held.
				await page.keyboard.down("Control");
				await moveToViewportCenter(page, 6);
				await page.mouse.wheel(0, -100);
				await expect(page.locator("canvas#yte-osd")).toBeVisible({ timeout: 5_000 });
				await expect.poll(() => readRate(page), { timeout: 5_000 }).toBeCloseTo(baseline + 0.5, 2);
				await page.keyboard.up("Control");

				await showCaption(page, "Speed is one full step above where it was");
				await page.waitForTimeout(3000);
				await hideCaption(page);
			},
			siteKey: "speed-change-per-scroll"
		}
	}
};
