import type { Page } from "@playwright/test";

import { PlayerStates } from "@/src/utils/_tests/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import { getValueFromYouTubePlayer } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/** Starts a second tab's player (muted, script-started) the way the spec does. */
async function playInBackground(pageB: Page): Promise<void> {
	await pageB.keyboard.press("ShiftLeft");
	await pageB.evaluate(async () => {
		const video =
			document.querySelector<HTMLVideoElement>("#movie_player video") ??
			document.querySelector<HTMLVideoElement>("video");
		if (!video) return;
		video.muted = true;
		if (video.paused) {
			try {
				await video.play();
			} catch {
				// retried by the wait below once the gesture lands
			}
		}
	});
	await pageB.waitForFunction(
		() => {
			const video =
				document.querySelector<HTMLVideoElement>("#movie_player video") ??
				document.querySelector<HTMLVideoElement>("video");
			return !!video && !video.paused && video.readyState >= 2;
		},
		{ timeout: 15_000 }
	);
}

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
 * Pause background players: the recorded tab plays on camera, a second
 * tab starts a video, and the feature freezes the first one — the
 * motion stopping while the bar flips to the play icon is the visible
 * moment. Same-video tabs do NOT self-pause: the spec's disabled test
 * proves page A keeps playing with the feature off.
 */
export const pauseBackgroundPlayers: DemoScenario = {
	caption: "Pause background players",
	featureId: "pauseBackgroundPlayers",
	id: "pauseBackgroundPlayers",
	pageType: "watch",
	run: async (page) => {
		await showControls(page);
		await showCaption(page, "This tab keeps playing for now");
		await page.waitForTimeout(2000);

		await enableFeature(page, "pauseBackgroundPlayers.enabled");
		// Tab B's playback is what trips the feature.
		await showCaption(page, "Tab B starts playing and this tab freezes");

		const pageB = await page.context().newPage();
		let pageBVideo: null | string = null;
		try {
			await pageB.goto(page.url(), { timeout: 60_000, waitUntil: "domcontentloaded" });
			await playInBackground(pageB);

			// The feature pauses the recorded tab the moment tab B plays.
			await expect
				.poll(async () => await getValueFromYouTubePlayer(page, "getPlayerState", "watch"), {
					timeout: 15_000
				})
				.toBe(PlayerStates.PAUSED);

			// Dwell on the frozen frame so the narration can be read.
			await page.waitForTimeout(2000);
			// Caption off before the pointer parks on the control bar.
			await hideCaption(page);
			// Keep the bar up so the frozen frame and the play icon read.
			await showControls(page);
			await page.waitForTimeout(2000);
		} finally {
			pageBVideo =
				(await pageB
					.video()
					?.path()
					.catch(() => null)) ?? null;
			await pageB.close().catch(() => undefined);
			// Tab B's recording is never emitted; drop it so raw/ stays clean.
			if (pageBVideo) {
				const { unlink } = await import("fs/promises");
				await unlink(pageBVideo).catch(() => undefined);
			}
		}
	},
	siteKey: "pause-background-players"
};
