import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { getCurrentVolume, waitForYoutubePlayerReady } from "@/src/utils/_tests/player";
import { readStoredState } from "@/src/utils/_tests/storage";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { hideCaption, showCaption } from "../captions";

/** Keeps the control bar on camera (pointer rests on the chrome itself). */
async function showControls(page: Page): Promise<void> {
	const bar = page.locator(".ytp-chrome-bottom");
	const box = await bar.boundingBox().catch(() => null);
	if (box && box.height > 0) {
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
		await page.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2, { steps: 4 });
	}
}

/**
 * Remember last volume: scroll the level on camera (the wheel OSD
 * pulses), prove the extension recorded it, reload, and show the
 * player coming back at the same level with the slider parked there.
 * The stored-value gate is what separates the feature from YouTube's
 * own native volume persistence — the spec's note: the player value
 * alone proves nothing.
 */
export const rememberVolume: DemoScenario = {
	audio: true,
	caption: "Remember last volume",
	featureId: "rememberVolume",
	id: "rememberVolume",
	pageType: "watch",
	run: async (page) => {
		await showCaption(page, "This volume gets remembered for next time");
		// Dwell so the opening narration can be read.
		await page.waitForTimeout(2000);
		await enableFeature(page, "rememberVolume.enabled");
		// The wheel step itself is YTE's scroll-wheel volume control:
		// probed native YouTube does nothing on wheel over the player
		// (the first cut's six notches left the level untouched), so arm
		// it too — its OSD pulses are the visible change on camera.
		await enableFeature(page, "scrollWheelVolumeControl.enabled");
		const before = await getCurrentVolume(page, "watch");
		if (before === null) throw new Error("player reported no volume to move from");
		// Direction with headroom: down from a high level, up from a low
		// one. A level driven to 0 is recorded but never restored (the
		// spec's truthy guard), so the demo never lands there.
		const scrollDown = before > 50;
		const delta = scrollDown ? 160 : -160;

		const player = await page.locator("#movie_player").boundingBox();
		if (!player) throw new Error("player has no bounding box");
		await page.mouse.move(player.x + player.width * 0.5, player.y + player.height * 0.55, {
			steps: 12
		});
		await showActionOverlay(page, scrollDown ? "Scroll ↓" : "Scroll ↑");
		await showCaption(page, "The level moves and gets remembered as it goes");
		for (let i = 0; i < 6; i++) {
			await page.mouse.wheel(0, delta);
			await page.waitForTimeout(400);
		}
		await expect.poll(() => getCurrentVolume(page, "watch"), { timeout: 5_000 }).not.toBe(before);
		await hideActionOverlay(page);
		const after = await getCurrentVolume(page, "watch");
		if (after === null || after === before || after === 0) {
			throw new Error(`the wheel did not move the volume (before ${before}, after ${after})`);
		}

		// The observable contract: the feature recorded the level (not
		// just YouTube's own persistence).
		await expect
			.poll(
				async () =>
					(
						(await readStoredState(page)) as {
							rememberVolume?: { watchPageVolume?: number };
						}
					).rememberVolume?.watchPageVolume,
				{ timeout: 10_000 }
			)
			.toBe(after);

		// Caption off before the reload takes the page away.
		await hideCaption(page);
		await page.reload();
		await waitForYoutubePlayerReady(page, "watch");
		await showCaption(page, "Reload and the stored level comes back");
		await expect
			.poll(() => getCurrentVolume(page, "watch"), { intervals: [200], timeout: 10_000 })
			.toBe(after);

		// Dwell so the restored-level narration can be read.
		await page.waitForTimeout(2000);

		// The slider on camera, parked at the restored level.
		await hideCaption(page);
		await showControls(page);
		await page.waitForTimeout(2400);
	},
	siteKey: "remember-last-volume"
};
