import type { Page } from "@playwright/test";

import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/** The real `#shorts-player video` element state (probed element in the feature spec). */
async function readVideoState(page: Page): Promise<{
	currentTime: number;
	duration: number;
	paused: boolean;
}> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
		if (!video) return { currentTime: 0, duration: 0, paused: false };
		return { currentTime: video.currentTime, duration: video.duration, paused: video.paused };
	});
}

/**
 * Seeks the real element to just before its end and starts playback, so the
 * finish that follows is the player's own (loop or stop), not a simulated
 * progress sample. The play() promise is not awaited: on the shorts fixture
 * under recording it never settles (see doubleClickLikeShorts), so the
 * paused-flag poll is the playback gate.
 */
async function seekNearEndAndPlay(page: Page): Promise<void> {
	await expect
		.poll(async () => (await readVideoState(page)).duration, { timeout: 15_000 })
		.toBeGreaterThan(3);
	const { duration } = await readVideoState(page);
	await page.evaluate(
		(target) => {
			const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
			if (!video) return;
			video.currentTime = target;
			void video.play().catch(() => undefined);
		},
		Math.max(0, duration - 1.2)
	);
	await expect
		.poll(async () => (await readVideoState(page)).paused, { timeout: 15_000 })
		.toBe(false);
}

/**
 * Polls until the playhead has been seen near the end and then wrapped back
 * to the start still playing: YouTube loops the Shorts element (loop=true),
 * so a genuine finish restarts it on camera.
 */
async function waitForLoopRestart(page: Page): Promise<void> {
	let sawNearEnd = false;
	await expect
		.poll(
			async () => {
				const state = await readVideoState(page);
				if (state.duration > 0 && state.currentTime >= state.duration - 2) sawNearEnd = true;
				return sawNearEnd && state.currentTime < 1 && !state.paused;
			},
			{ timeout: 10_000 }
		)
		.toBe(true);
}

/**
 * Stop a Short at its end: the same real finish twice. With the feature
 * off the Short plays through its end and loops back to the start on
 * camera; with it on, the feature pauses the element on its last frame
 * (duration - 0.05, probed in its spec) and holds it there.
 */
export const stopShortsAtEnd: DemoScenario = {
	caption: "Stop a Short at its end",
	featureId: "stopShortsAtEnd",
	id: "stopShortsAtEnd",
	pageType: "shorts",
	run: async (page) => {
		// Pinned off: a finished short loops (the same finish, no stop).
		await disableFeature(page, "stopShortsAtEnd.enabled");
		await showCaption(page, "With it off, a finished Short just loops");
		await seekNearEndAndPlay(page);
		await waitForLoopRestart(page);
		// Hold on the restarted playback so the loop reads before switching.
		await page.waitForTimeout(1500);
		await hideCaption(page);

		await enableFeature(page, "stopShortsAtEnd.enabled");
		await page.waitForTimeout(500);
		// Swap narration as the same finish is about to run again.
		await showCaption(page, "Switch it on and it holds the last frame");

		// The same finish now stops: paused on the last frame instead of looping.
		await seekNearEndAndPlay(page);
		await expect
			.poll(
				async () => {
					const state = await readVideoState(page);
					return (
						state.paused === true && state.duration > 0 && state.currentTime >= state.duration - 0.5
					);
				},
				{ timeout: 10_000 }
			)
			.toBe(true);

		// Trailing beat: the last frame keeps holding under the narration.
		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	siteKey: "stop-shorts-at-end",
	// A real play() on the shorts fixture never settles (see seekNearEndAndPlay);
	// the paused-flag polls inside the run are the playback gates instead.
	skipPlaybackCheck: true
};
