import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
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
 * Press-and-hold speed: a stationary press-and-hold plays at the configured hold speed (2x by
 * YouTube's native default, or the chosen value here) and reverts on release. Gates = the rate
 * polls (2, then 3.5 after raising the setting) with the OSD painted during each hold.
 */
export const playbackHoldSpeed: FeatureDemo<"playbackHoldSpeed"> = {
	base: {
		caption: "Press-and-hold speed",
		id: "holdSpeed",
		pageType: "watch",
		run: async (page) => {
			await enableFeature(page, "playbackHoldSpeed.enabled");
			await page.evaluate(async () => {
				const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
				if (video?.paused) await video.play().catch(() => undefined);
			});

			const player = page.locator("#movie_player");
			const box = await player.boundingBox();
			if (!box) throw new Error("no player box");
			const x = box.x + box.width / 2;
			const y = box.y + box.height * 0.35;

			// Beat 1 (default holdSpeed 2): a stationary press-and-hold shows the 2x hold.
			await showCaption(page, "Press and hold and the player speeds up");
			const baseline = await readRate(page);
			await page.mouse.move(x, y, { steps: 6 });
			await page.mouse.down();
			await expect.poll(() => readRate(page), { timeout: 8_000 }).toBe(2);
			await expect(page.locator("canvas#yte-osd")).toBeVisible({ timeout: 5_000 });
			await page.waitForTimeout(2000);
			await page.mouse.up();
			await expect.poll(() => readRate(page), { timeout: 8_000 }).toBe(baseline);

			// Beat 2: raise the hold speed - the same hold now runs at the configured speed.
			await showCaption(page, "Set the hold speed higher and the hold follows");
			await setOption(page, "playbackHoldSpeed.holdSpeed", 3.5);
			await page.waitForTimeout(2000);
			await page.mouse.move(x, y, { steps: 6 });
			await page.mouse.down();
			await expect.poll(() => readRate(page), { timeout: 8_000 }).toBe(3.5);
			await expect(page.locator("canvas#yte-osd")).toBeVisible({ timeout: 5_000 });
			await page.waitForTimeout(2000);
			await page.mouse.up();
			await showCaption(page, "Release and the speed returns to normal");
			await expect.poll(() => readRate(page), { timeout: 8_000 }).toBe(baseline);
			await page.waitForTimeout(2000);
			await hideCaption(page);
		},
		siteKey: "hold-speed"
	},
	featureId: "playbackHoldSpeed"
};
