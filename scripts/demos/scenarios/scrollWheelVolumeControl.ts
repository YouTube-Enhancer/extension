import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

/** Current player volume, or null when there is no video element to read. */
async function readVolume(page: Page): Promise<null | number> {
	return await page.evaluate(() => {
		const video =
			document.querySelector<HTMLVideoElement>("#movie_player video") ??
			document.querySelector<HTMLVideoElement>("video");
		return video ? video.volume : null;
	});
}

/**
 * Pilot scenario (plan 002 Step 7): scroll-wheel volume control on a watch
 * page, audio on — the demo where sound matters. The tap-based recording
 * follows `video.volume` through the gain stage, so the audience both sees
 * the OSD move and hears the level change.
 *
 * Down first, then up: at YouTube's usual starting volume an up-first scroll
 * would be clamped at 100 % and the first beats would show nothing.
 */
export const scrollWheelVolumeControl: DemoScenario = {
	audio: true,
	caption: "Scroll wheel volume control",
	featureId: "scrollWheelVolumeControl",
	id: "scrollWheelVolumeControl",
	pageType: "watch",
	run: async (page) => {
		const before = await readVolume(page);
		if (before === null) throw new Error("no <video> element to scroll over");

		// Human-style approach: hover the player before anything happens, so
		// the recording opens on a pointer resting over the video, not a
		// cursor that teleports onto it mid-frame.
		const player = await page.locator("#movie_player").boundingBox();
		if (!player) throw new Error("player has no bounding box");
		await page.mouse.move(player.x + player.width * 0.5, player.y + player.height * 0.55, {
			steps: 12
		});
		await page.waitForTimeout(800);

		await enableFeature(page, "scrollWheelVolumeControl.enabled");
		await page.waitForTimeout(700);

		// Three ticks down: the sanity gate fires here, at the midpoint. The
		// demo deliberately returns to where it started (net-zero change), so
		// asserting on the FINAL volume could never pass — and YouTube's
		// loudness factor means getVolume() (100) and video.volume (0.8933…)
		// never agree anyway; only the element's own movement proves it.
		for (let i = 0; i < 3; i++) {
			await page.mouse.wheel(0, 160);
			await page.waitForTimeout(650);
		}
		await expect.poll(() => readVolume(page), { timeout: 5_000 }).toBeLessThan(before);

		// Three ticks back up: the OSD pulses in both directions and the
		// recording ends exactly where it began.
		for (let i = 0; i < 3; i++) {
			await page.mouse.wheel(0, -160);
			await page.waitForTimeout(650);
		}
		// Trailing beat: let the last OSD fade before the video ends.
		await page.waitForTimeout(1200);
	},
	siteKey: "scroll-wheel-volume-control"
};
