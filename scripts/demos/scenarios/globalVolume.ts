import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { getCurrentVolume } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Always start videos at this volume: the configured start volume
 * lands on the player the moment the feature is enabled. The visible
 * moment is YouTube's own volume slider — parked on camera at the
 * starting level BEFORE the enable, its fill jumps when the feature
 * fires (the first cut set the level invisibly: no slider, no OSD, so
 * the viewer saw nothing happen).
 */
export const globalVolume: DemoScenario = {
	caption: "Always start videos at this volume",
	featureId: "globalVolume",
	id: "globalVolume",
	pageType: "watch",
	run: async (page) => {
		await showCaption(page, "Pick the volume every video opens at");
		const before = await getCurrentVolume(page, "watch");
		// A big readable jump either way: the slider fill has to MOVE on
		// camera (a 25 → 40 nudge reads as nothing at slider width).
		const target = (before ?? 50) > 50 ? 20 : 70;
		await setOption(page, "globalVolume.volume", target);

		// Dwell so the caption is readable before the pointer takes over.
		await page.waitForTimeout(2200);
		// Caption off before the pointer works the bottom of the player.
		await hideCaption(page);
		// Park on the volume area first so the slider shows the START
		// level before the feature fires (YouTube only raises the popup
		// for real movement over the area — probed).
		const player = page.locator("#movie_player");
		const box = await player.boundingBox();
		if (box) {
			await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40, { steps: 8 });
			await page.waitForTimeout(400);
		}
		const area = page.locator(".ytp-volume-area");
		await area.hover({ force: true });
		if (box) {
			await page.mouse.move(box.x + box.width / 2 - 30, box.y + box.height - 40, { steps: 4 });
		}
		await area.hover({ force: true });
		await expect(page.locator(".ytp-volume-slider")).toBeVisible({ timeout: 5_000 });
		// Caption the jump to watch for.
		await showCaption(page, `Slider lands on ${target}%`);
		// Pre: the fill sits at the starting level, on camera.
		await page.waitForTimeout(2200);

		await enableFeature(page, "globalVolume.enabled");
		await expect
			.poll(() => getCurrentVolume(page, "watch"), { intervals: [200], timeout: 10_000 })
			.toBe(target);
		// Caption off before the pointer nudges the volume area again.
		await hideCaption(page);
		// The pointer never left the area, so the open popup's fill has
		// jumped to the new level live. Nudge once more, then hold.
		await area.hover({ force: true });
		if (box) {
			await page.mouse.move(box.x + box.width / 2 - 30, box.y + box.height - 40, { steps: 4 });
		}
		await showCaption(page, `Every video now starts at ${target}%`);
		await page.waitForTimeout(2400);
		await hideCaption(page);
	},
	siteKey: "always-start-videos-with-this-volume"
};
