import type { Page } from "@playwright/test";

import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

/** The short the feed is currently showing (null when the URL has no /shorts/ id). */
function getShortId(url: string): Nullable<string> {
	const match = url.match(/shorts\/([^/?]+)/);
	return match?.[1] ?? null;
}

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
 * Reports `fraction` of the duration and then a restart at 0 through
 * the player's progress state. This is the same simulation seam as
 * shortsAutoScroll's helper: the feature reads `getProgressState()`
 * (probed in its spec) and at the near-end sample it pauses the real
 * video element and seeks it to duration - 0.05, while the restart
 * sample is what a looped Short reports with the feature off.
 */
async function simulateProgressThenRestart(page: Page, fraction: number): Promise<void> {
	await moveToViewportCenter(page, 1);
	await page.evaluate(async (progressFraction) => {
		// tsx keepNames wraps `const delay = …` in a page-side __name; the
		// identity shim keeps it resolvable (capabilities.ts pattern).
		(window as unknown as { __name?: (fn: unknown) => unknown }).__name ??= (fn) => fn;
		const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
		for (let i = 0; i < 100; i++) {
			const p = document.querySelector<YouTubePlayerDiv>("#shorts-player");
			if (p) {
				const v = p.querySelector<HTMLVideoElement>("video");
				if (
					v &&
					Number.isFinite(v.duration) &&
					v.duration > 0 &&
					typeof p.getProgressState === "function"
				)
					break;
			}
			await delay(100);
		}
		const player = document.querySelector<YouTubePlayerDiv>("#shorts-player")!;
		player.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
		player.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
		player.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
		const video = player.querySelector<HTMLVideoElement>("video")!;
		const originalGetProgressState = player.getProgressState.bind(player);
		const { duration } = originalGetProgressState();
		let current = duration * progressFraction;
		player.getProgressState = () => ({
			...originalGetProgressState(),
			current,
			duration
		});
		video.dispatchEvent(new Event("timeupdate"));
		current = 0;
		video.dispatchEvent(new Event("timeupdate"));
	}, fraction);
}

/**
 * Stop a Short at its end: finishing a short with the feature off just
 * loops it (pre-beat), then with the feature on the same finish pauses
 * the real video on its last frame on camera.
 */
export const stopShortsAtEnd: DemoScenario = {
	caption: "Stop a Short at its end",
	featureId: "stopShortsAtEnd",
	id: "stopShortsAtEnd",
	pageType: "shorts",
	run: async (page) => {
		const initialId = getShortId(page.url());
		if (!initialId) throw new Error(`no short id in ${page.url()}`);

		// Pinned off: a finished short loops (the same finish, no stop).
		await disableFeature(page, "stopShortsAtEnd.enabled");
		await showCaption(page, "With it off, a finished Short just loops");
		await simulateProgressThenRestart(page, 0.995);
		await page.waitForTimeout(2000);
		// Control gate: still the same short (the exemplar's loop-proof gate). The real element's
		// currentTime is not used here: the fixture plays in real time under the synthetic
		// progress, so it says nothing about the looped restart.
		await expect.poll(() => getShortId(page.url()), { timeout: 10_000 }).toBe(initialId);

		await enableFeature(page, "stopShortsAtEnd.enabled");
		await page.waitForTimeout(500);
		// Swap narration as the same finish is about to run again.
		await showCaption(page, "Switch it on and it holds the last frame");

		// The same finish now stops: the feature pauses the real video and
		// seeks it to duration - 0.05 (probed in its spec), so the hold is
		// a paused element sitting within half a second of the end.
		await simulateProgressThenRestart(page, 0.995);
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
	// The mechanism is synthetic timeupdates (in `run`) - a paused-but-loaded
	// player is enough, and a real play() on the shorts fixture never
	// settles (it used to hang the run forever).
	skipPlaybackCheck: true
};
