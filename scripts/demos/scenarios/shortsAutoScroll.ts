import type { Page } from "@playwright/test";

import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

/** The short the feed is currently showing (null when the URL has no /shorts/ id). */
function getShortId(url: string): Nullable<string> {
	const match = url.match(/shorts\/([^/?]+)/);
	return match?.[1] ?? null;
}

/**
 * Reports `fraction` of the duration and then a restart at 0 through
 * the player's progress state, so the feature either sees a completed
 * playthrough (fraction >= 0.99, its near-end threshold) or a restart
 * that never came close to the end (spec copy).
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
 * Shorts auto-scroll: finishing a short with the feature off just
 * restarts it (pre-beat proves the loop), then with the feature on the
 * same finish advances the feed to the next short on camera.
 */
export const shortsAutoScroll: DemoScenario = {
	caption: "Shorts auto-scroll",
	featureId: "shortsAutoScroll",
	id: "shortsAutoScroll",
	pageType: "shorts",
	run: async (page) => {
		const initialId = getShortId(page.url());
		if (!initialId) throw new Error(`no short id in ${page.url()}`);

		// Pre: feature off, a finished short loops — the URL must hold.
		await showCaption(page, "With it off, a finished short just loops");
		await simulateProgressThenRestart(page, 0.995);
		await page.waitForTimeout(1600);
		if (getShortId(page.url()) !== initialId) {
			throw new Error("the feed advanced with the feature off (native advance?)");
		}

		await enableFeature(page, "shortsAutoScroll.enabled");
		await page.waitForTimeout(500);
		// Swap narration as the same finish is about to run again.
		await showCaption(page, "Switch it on and that finish advances to the next short");

		// The same finish now advances the feed.
		await simulateProgressThenRestart(page, 0.995);
		await expect.poll(() => getShortId(page.url()), { timeout: 10_000 }).not.toBe(initialId);

		// The next short plays on camera.
		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	siteKey: "shorts-auto-scroll",
	// The mechanism is synthetic timeupdates (in `run`) — a paused-but-loaded
	// player is enough, and a real play() on the shorts fixture never
	// settles (it used to hang the run forever).
	skipPlaybackCheck: true
};
