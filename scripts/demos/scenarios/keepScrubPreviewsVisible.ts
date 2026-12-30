import type { Page } from "@playwright/test";

import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

// The probed preview surface (spec reads the same selectors): the tooltip element and its
// timestamp pill are what YouTube hides when a seek finishes loading (#1365).
type PreviewState = {
	display: null | string;
	hover: boolean;
	opacity: null | number;
	pillText: string;
};

/**
 * Throttle so the dropped seek genuinely buffers for a few seconds: with the segment already
 * downloaded YouTube restores the preview on its own and neither beat would show anything.
 * This is the one staging trick the clip cannot do without - a fast connection records a
 * video of nothing, and the gates below fail the run instead.
 */
const THROTTLE_KBPS = 1200;
const SWEEP_STEP_MS = 450;

/** The reported gesture on camera: hover, drag-seek far, sweep while it loads, then stop. */
async function dragSeekWhileSweeping(page: Page): Promise<string> {
	await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
	const paused = await page.evaluate(
		() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? true
	);
	if (paused) {
		await page.keyboard.press("k");
		await expect
			.poll(
				() =>
					page.evaluate(
						() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused
					),
				{ timeout: 15_000 }
			)
			.toBe(false);
	}
	const box = await page.locator(".ytp-progress-bar").boundingBox();
	if (!box) throw new Error("the progress bar has no box to hover");
	const y = box.y + box.height / 2;
	const at = (frac: number) => box.x + box.width * frac;
	// Drop spot: far from the current position and outside the buffered ranges, so the seek
	// loads (and buffers) instead of landing instantly from what MSE already holds.
	const computed = await page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("#movie_player video");
		const duration = video?.duration ?? 0;
		const currentFrac = duration > 0 && video ? video.currentTime / duration : 0;
		const buffered: [number, number][] = [];
		if (video && duration > 0) {
			for (let i = 0; i < video.buffered.length; i++) {
				buffered.push([video.buffered.start(i) / duration, video.buffered.end(i) / duration]);
			}
		}
		// No inner helper arrow here: the demo bundler wraps named inner functions in a __name
		// helper that does not survive serialization into the page (ReferenceError on record).
		let target = 0.75;
		let best = -1;
		for (let frac = 0.1; frac <= 0.8; frac += 0.05) {
			const distance = Math.abs(frac - currentFrac);
			let hit = false;
			for (const [rangeStart, rangeEnd] of buffered) {
				if (frac > rangeStart - 0.02 && frac < rangeEnd + 0.02) hit = true;
			}
			if (distance >= 0.3 && !hit && distance > best) {
				best = distance;
				target = frac;
			}
		}
		return {
			startFrac: Math.min(0.95, Math.max(0.05, target + (target < 0.5 ? 0.2 : -0.2))),
			targetFrac: target
		};
	});
	const { startFrac, targetFrac } = computed;
	// Hover until the preview shows, with its timestamp, then drag and drop far away. The loop
	// wiggles the pointer while waiting: a sprite that finishes loading under a stationary
	// mouse still needs a mousemove before YouTube updates the tooltip, and under the throttle
	// that load can trail the hover by many seconds (Dec 2026 recording attempts).
	// The pointer leaves the bar and re-enters it first: after beat 1 it is parked on the bar
	// in the bug's hidden state, and in-bar moves alone never restore the preview (the spec's
	// probe) - only a fresh entry does. That parked state, not the network, is what stalled
	// beat 2's hover in the Dec 2026 attempts that reloads were tried for.
	await page.mouse.move(at(startFrac), y - 60, { steps: 5 });
	await page.mouse.move(at(startFrac), y, { steps: 10 });
	let hoverVisible = false;
	for (let attempt = 0; attempt < 60 && !hoverVisible; attempt++) {
		hoverVisible = isPreviewVisible(await readPreviewState(page));
		if (!hoverVisible) {
			await page.mouse.move(at(startFrac) + (attempt % 2 === 0 ? 3 : -3), y, { steps: 1 });
			await page.waitForTimeout(450);
		}
	}
	expect(hoverVisible, "the hover preview must show before the drag").toBe(true);
	const { pillText: hoverPillText } = await readPreviewState(page);
	await page.mouse.down();
	await page.mouse.move(at(targetFrac), y, { steps: 25 });
	await page.waitForTimeout(300);
	await page.mouse.up();
	// Sweep along the bar while the target loads, then stop dead: the pointer never leaves.
	let resumed = false;
	for (let i = 0; i < 80 && !resumed; i++) {
		await page.mouse.move(at(targetFrac) + i * 5, y, { steps: 1 });
		await page.waitForTimeout(SWEEP_STEP_MS);
		resumed = await hasSeekResumed(page);
	}
	expect(resumed, "the dropped seek must finish loading while sweeping").toBe(true);
	// Settle past YouTube's buffering-end hides (probed up to ~250 ms after the clear).
	await page.waitForTimeout(1500);
	return hoverPillText;
}

async function hasSeekResumed(page: Page): Promise<boolean> {
	return page.evaluate(() => {
		const player = document.getElementById("movie_player");
		const video = document.querySelector<HTMLVideoElement>("#movie_player video");
		return !!(
			player &&
			video &&
			!video.paused &&
			!video.seeking &&
			video.readyState >= 3 &&
			!player.classList.contains("buffering-mode")
		);
	});
}

function isPreviewVisible(state: PreviewState): boolean {
	return state.display !== null && state.display !== "none" && (state.opacity ?? 0) > 0.5;
}

async function readPreviewState(page: Page): Promise<PreviewState> {
	return page.evaluate(() => {
		const player = document.getElementById("movie_player");
		const tip = document.querySelector(".ytp-tooltip.ytp-preview");
		const pill = document.querySelector(".ytp-tooltip-progress-bar-pill");
		return {
			display: tip ? getComputedStyle(tip).display : null,
			hover: player?.classList.contains("ytp-progress-bar-hover") ?? false,
			opacity: tip ? Number(getComputedStyle(tip).opacity) : null,
			pillText: (pill?.textContent ?? "").trim()
		};
	});
}

export const keepScrubPreviewsVisible: DemoScenario = {
	/**
	 * Keep scrub previews visible after seeking (#1365), told as one gesture twice:
	 * - Stock: hover the bar (preview up), drag-seek far, keep sweeping while it loads -
	 *   when playback resumes the preview is gone even though the pointer never left the
	 *   bar (gate: tooltip hidden after the resume settle, mouse unmoved since the sweep).
	 * - Feature on: the same gesture, opposite drop direction - when playback resumes the
	 *   preview is back on its own and stays while the mouse sits still (gate: tooltip
	 *   visible with the drop spot's timestamp, not the pre-seek hover one).
	 * The network is throttled inside the clip so the seek really buffers; without a slow
	 * load YouTube self-heals and there is nothing to show.
	 */
	caption: "Keep scrub previews visible after seeking",
	featureId: "keepScrubPreviewsVisible",
	id: "keepScrubPreviewsVisible",
	pageType: "watch",
	run: async (page) => {
		await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
		const session = await page.context().newCDPSession(page);
		await session.send("Network.enable");
		await session.send("Network.emulateNetworkConditions", {
			downloadThroughput: (THROTTLE_KBPS * 1024) / 8,
			latency: 150,
			offline: false,
			uploadThroughput: -1
		});
		await session.send("Network.clearBrowserCache");

		// Beat 1 (stock): the preview vanishes when the seek resumes under a still pointer.
		await disableFeature(page, "keepScrubPreviewsVisible.enabled");
		await showCaption(page, "Seek while hovering - and the preview vanishes on resume");
		await dragSeekWhileSweeping(page);
		const stockState = await readPreviewState(page);
		expect(
			isPreviewVisible(stockState),
			"stock: the preview must be hidden after the resume, mouse unmoved"
		).toBe(false);
		await page.waitForTimeout(1200);
		await hideCaption(page);

		// Beat 2 (feature on): same gesture, preview back on its own and staying.
		await enableFeature(page, "keepScrubPreviewsVisible.enabled");
		await showCaption(page, "With the feature on, it comes back by itself");
		const hoverPillText = await dragSeekWhileSweeping(page);
		await expect
			.poll(async () => isPreviewVisible(await readPreviewState(page)), { timeout: 15_000 })
			.toBe(true);
		const onState = await readPreviewState(page);
		expect(onState.hover, "the hover class must be back without a mouse move").toBe(true);
		expect(
			onState.pillText,
			"the restored preview must show the drop spot, not the pre-seek hover timestamp"
		).not.toBe(hoverPillText);
		// Hold the beat with the mouse parked on the bar: it stays up past YouTube's delayed
		// post-seek hide (probed ~200-260ms after the buffering clear; the feature re-dispatches
		// at +400ms). The hold is kept inside that probed window - much longer stillness lets
		// YouTube's idle tooltip timeout hide it again regardless of the seek (Dec 2026 attempt).
		await page.waitForTimeout(600);
		expect(
			isPreviewVisible(await readPreviewState(page)),
			"the preview must still be up while the mouse sits still"
		).toBe(true);
		await hideCaption(page);

		await session.send("Network.emulateNetworkConditions", {
			downloadThroughput: -1,
			latency: 0,
			offline: false,
			uploadThroughput: -1
		});
	},
	// The emit guard derives the expected key from the README label ("Keep Scrub Previews
	// Visible After Seeking"), so the siteKey carries the full slug, not the shortened form.
	siteKey: "keep-scrub-previews-visible-after-seeking"
};
