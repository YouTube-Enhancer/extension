import type { Page } from "@playwright/test";

import { expectBodyWithClass } from "@/src/utils/_tests/assertions";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

// Mirrors index.css; the factory derives the classes from the feature id (spec :25-26).
const bodyClass = "yte-show-controls-while-scrubbing";
const keyboardClass = "yte-show-controls-while-scrubbing-keyboard";

type ScrubState = {
	/** Computed opacity of `.ytp-chrome-bottom`; null when the chrome container is absent. */
	chromeOpacity: null | string;
	/** Computed opacity of `.ytp-chrome-controls` (the row wrapper YouTube fades on seek). */
	controlsOpacity: null | string;
	/** Whether the body carries the feature's keyboard-hold class. */
	keyboardHold: boolean;
};

/** Parks the pointer off the player and polls until the chrome has faded out. */
async function expectChromeHidden(page: Page): Promise<void> {
	await page.mouse.move(5, 5);
	await expect
		.poll(
			async () => {
				const state = await readScrubState(page);
				return state.chromeOpacity !== null && Number(state.chromeOpacity) < 0.05;
			},
			{ timeout: 10_000 }
		)
		.toBe(true);
}

/**
 * Drives the player into the reported state: a playing video whose controls have autohidden,
 * with the pointer parked away from the player so YouTube's idle timer stays satisfied. An ad
 * is waited out first because ads hold the chrome visible and would make every opacity
 * reading meaningless.
 */
async function reachAutohiddenPlayingState(page: Page): Promise<void> {
	await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
	// Reveal the controls first so the play button can be reached, then start playback:
	// YouTube only autohides while the video is actually playing.
	const playerBox = await page.locator("#movie_player").boundingBox();
	if (playerBox) {
		await page.mouse.move(playerBox.x + playerBox.width / 2, playerBox.y + playerBox.height / 2, {
			steps: 4
		});
	}
	await page.waitForTimeout(300);
	const paused = await page.evaluate(
		() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? true
	);
	if (paused) await page.locator("button.ytp-play-button").click();
	// Park the pointer off the player (the masthead corner), then wait out YouTube's own autohide.
	await expectChromeHidden(page);
}

/** Current playback position, or -1 when there is no playable video element. */
function readCurrentTime(page: Page): Promise<number> {
	return page.evaluate(
		() => document.querySelector<HTMLVideoElement>("#movie_player video")?.currentTime ?? -1
	);
}

/**
 * The scrub probe (the spec's reads, plus the keyboard-hold class): the computed
 * opacities of `.ytp-chrome-bottom` and its `.ytp-chrome-controls` row are the
 * containers the feature's !important rules force visible, and the body class
 * proves the keyboard hold (not a stock wake) is doing the holding.
 */
async function readScrubState(page: Page): Promise<ScrubState> {
	return page.evaluate((holdClass) => {
		const chrome = document.querySelector(".ytp-chrome-bottom");
		const controls = document.querySelector(".ytp-chrome-controls");
		return {
			chromeOpacity: chrome ? getComputedStyle(chrome).opacity : null,
			controlsOpacity: controls ? getComputedStyle(controls).opacity : null,
			keyboardHold: document.body.classList.contains(holdClass)
		};
	}, keyboardClass);
}

export const showControlsWhileScrubbing: DemoScenario = {
	/**
	 * Show controls while scrubbing, told through arrow keys (the feature's
	 * keyboard half, probed in index.css):
	 * - Stock: playing unattended, the chrome hides; arrow keys woke it for
	 *   those presses, then it fades again within seconds (gate: opacity
	 *   samples below 1 after the presses stop).
	 * - Feature on: idle still hides (the feature never pins the chrome),
	 *   then sustained arrow scrubbing - presses spaced past stock's
	 *   re-hide point - holds both chrome rows at exactly "1" via the
	 *   keyboard-hold class, and stopping lets it fade again. Every gate
	 *   contradicts stock behavior at that instant, so a dead feature
	 *   fails the run instead of recording a video of nothing.
	 */
	caption: "Show controls while scrubbing",
	featureId: "showControlsWhileScrubbing",
	id: "showControlsWhileScrubbing",
	pageType: "watch",
	run: async (page) => {
		// Beat 1 (stock): playing unattended, the controls hide on camera.
		await disableFeature(page, "showControlsWhileScrubbing.enabled");
		await showCaption(page, "Playing unattended, the controls hide");
		await reachAutohiddenPlayingState(page);
		await hideCaption(page);

		// Stock arrow scrubbing: presses wake the chrome, then it fades again.
		const stockBefore = await readCurrentTime(page);
		await showCaption(page, "Arrow keys wake them, then they fade again");
		await page.keyboard.press("ArrowRight");
		await page.waitForTimeout(1000);
		await page.keyboard.press("ArrowRight");
		expect(
			await readCurrentTime(page),
			"the stock arrow keys must actually have sought forward"
		).toBeGreaterThan(stockBefore + 5);
		await expect
			.poll(
				async () => {
					const state = await readScrubState(page);
					return state.chromeOpacity === null ? null : Number(state.chromeOpacity);
				},
				{ timeout: 8_000 }
			)
			.toBeLessThan(1);
		await hideCaption(page);

		// Beat 2 (feature on): idle still hides, then arrow scrubbing holds them.
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await showCaption(page, "Arrow scrubbing now keeps them on screen");
		await reachAutohiddenPlayingState(page);
		const featureBefore = await readCurrentTime(page);
		for (let i = 0; i < 4; i++) {
			await page.keyboard.press("ArrowRight");
			if (i === 2) {
				// ~3.6 s after the first press: past stock's re-hide point, the
				// feature's hold must still read exactly fully visible.
				const midState = await readScrubState(page);
				expect(midState.keyboardHold, "the keyboard-hold class must be on mid-scrub").toBe(true);
				expect(midState.chromeOpacity, "chrome container held visible mid-scrub").toBe("1");
				expect(midState.controlsOpacity, "chrome row held visible mid-scrub").toBe("1");
			}
			await page.waitForTimeout(1200);
		}
		await page.waitForTimeout(1500);
		const heldState = await readScrubState(page);
		expect(heldState.keyboardHold, "the keyboard-hold class must still be on").toBe(true);
		expect(heldState.chromeOpacity, "chrome container held visible after scrubbing").toBe("1");
		expect(heldState.controlsOpacity, "chrome row held visible after scrubbing").toBe("1");
		expect(
			await readCurrentTime(page),
			"the arrow keys must actually have sought forward"
		).toBeGreaterThan(featureBefore + 12);
		await hideCaption(page);

		// Closing proof: stop scrubbing and the hold expires; chrome fades as usual.
		await showCaption(page, "Stop scrubbing and they fade away");
		await expectChromeHidden(page);
		await page.waitForTimeout(1200);
		await hideCaption(page);
	},
	siteKey: "show-controls-while-scrubbing"
};
