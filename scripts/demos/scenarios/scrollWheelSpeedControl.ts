import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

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
 * Scroll-wheel speed control (plan 002 Step 8): the feature is
 * modifier-gated by design, so Ctrl stays held across the gesture (the
 * feature calls `preventScroll` in the capture phase, so Ctrl+wheel does not
 * zoom the page). Audio on — the pitch shift is half the demo. Midpoint gate
 * again: the sequence returns to its starting speed.
 */
export const scrollWheelSpeedControl: DemoScenario = {
	audio: true,
	caption: "Scroll wheel speed control",
	featureId: "scrollWheelSpeedControl",
	id: "scrollWheelSpeedControl",
	pageType: "watch",
	run: async (page) => {
		const before = await readSpeed(page);
		if (before === null) throw new Error("no <video> element to scroll over");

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
		// Three notches up: speed climbs (OSD pulses, pitch rises).
		for (let i = 0; i < 3; i++) {
			await page.mouse.wheel(0, -160);
			await page.waitForTimeout(650);
		}
		// Sanity gate at the midpoint: the feature must have moved the rate.
		await expect.poll(() => readSpeed(page), { timeout: 5_000 }).toBeGreaterThan(before);

		// Three notches back down: the demo ends where it began.
		for (let i = 0; i < 3; i++) {
			await page.mouse.wheel(0, 160);
			await page.waitForTimeout(650);
		}
		await page.keyboard.up("Control");
		await page.waitForTimeout(1200);
	},
	siteKey: "scroll-wheel-speed-control"
};
