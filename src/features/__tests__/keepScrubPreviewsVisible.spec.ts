import type { Page } from "@playwright/test";

import { hasAuthState } from "@/src/utils/_tests/auth";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { loginRequiredPages } from "@/src/utils/_tests/utils";
import {
	enterPage,
	expect,
	test,
	verifyDefaults,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence,
	verifyShippedDefaults
} from "@/tests/harness";

/**
 * watch only: the probed mechanism (and every flow below) is the watch player's progress bar.
 * Live shares the /watch document, but its fixture hunt is slow and the storyboard previews of
 * a live DVR bar are not the probed behavior - same watch-only precedent as pauseUntilClick.
 */
const testPages = ["watch"] as const;
const { home, watch } = pageTypeRecord;
const featureKey = "keepScrubPreviewsVisible.enabled";

/**
 * Download budget for the throttled seeks below. The probe buffered a distant seek ~2.4 s at
 * 2.5 Mbps, but adaptive quality can shrink segments enough to make even that feel instant;
 * 900 kbps keeps several seconds of genuine buffering either way.
 */
const THROTTLE_KBPS = 900;
/** Sweep cadence while the seek loads: small real moves, as a viewer previewing the bar would. */
const SWEEP_STEP_MS = 350;

type PreviewState = {
	/** Computed display of the preview tooltip (`"none"` when hidden); null when absent. */
	display: null | string;
	/** Whether `#movie_player` carries `ytp-progress-bar-hover`. */
	hover: boolean;
	/** Computed opacity of `.ytp-tooltip.ytp-preview`; null when the tooltip does not exist yet. */
	opacity: null | number;
	/** The timestamp pill text inside the preview tooltip (what the probe samples). */
	pillText: string;
};

type SeekFlowOptions = {
	/** True when the feature is enabled: the preview must be back after the seek resumes. */
	expectVisibleAfterResume: boolean;
	/** Seek while paused instead of playing (the other probed half of the bug). */
	paused?: boolean;
};

/** Whether the seek that was dropped has finished loading (the resume instant). */
async function hasSeekResumed(page: Page, paused: boolean): Promise<boolean> {
	return page.evaluate((wasPaused) => {
		const player = document.getElementById("movie_player");
		const video = document.querySelector<HTMLVideoElement>("#movie_player video");
		if (!player || !video) return false;
		if (video.seeking || video.readyState < 3) return false;
		return wasPaused ? video.paused : !video.paused && !player.classList.contains("buffering-mode");
	}, paused);
}

function isPreviewVisible(state: PreviewState): boolean {
	return state.display !== null && state.display !== "none" && (state.opacity ?? 0) > 0.5;
}

/** Reads the preview tooltip the probe identified: `.ytp-tooltip.ytp-preview` plus its pill. */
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

/** Lifts the throttle again so harness reloads/navigations after the flow run at full speed. */
async function restoreNetwork(session: Awaited<ReturnType<typeof throttleNetwork>>): Promise<void> {
	await session.send("Network.emulateNetworkConditions", {
		downloadThroughput: -1,
		latency: 0,
		offline: false,
		uploadThroughput: -1
	});
}

/**
 * The reported flow, end to end: hover the bar until the preview shows, drag-seek to a distant
 * unbuffered spot, keep sweeping the pointer along the bar while it loads, then stop moving
 * and let the seek resume. The final assertion is the whole feature: with the feature on the
 * preview is back without any further mouse movement (and showing the drop position's
 * timestamp, not the pre-seek one); with it off the preview stays hidden until the pointer
 * moves again, which is the bug itself (and the positive control that the hidden state was
 * real).
 */
async function runDragSeekFlow(page: Page, options: SeekFlowOptions): Promise<void> {
	await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
	const readPaused = () =>
		page.evaluate(
			() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
		);
	if (options.paused) {
		if (!(await readPaused())) await page.keyboard.press("k");
		await expect.poll(readPaused, { timeout: 15000 }).toBe(true);
	} else if (await readPaused()) {
		// Reveal the controls first (after a previous flow or a reload settle the chrome may
		// already be autohidden, and the play button is not clickable while faded out), then
		// click play; the `k` shortcut is the fallback when the click does not land.
		await ensurePlayerControlsVisible(page, watch);
		await page
			.locator("button.ytp-play-button")
			.click()
			.catch(() => {});
		try {
			await expect.poll(readPaused, { timeout: 8000 }).toBe(false);
		} catch {
			await page.keyboard.press("k");
			await expect.poll(readPaused, { timeout: 15000 }).toBe(false);
		}
	}
	const networkSession = await throttleNetwork(page);

	// Pick the drop spot from the player's actual buffered ranges: repeated flows in one test
	// (reload / re-enable cycles) must seek outside what MSE already holds, or the seek lands
	// instantly and never buffers. Farthest unbuffered point from the current position wins.
	const { at, startFrac, targetFrac, y } = await page
		.evaluate(() => {
			const video = document.querySelector<HTMLVideoElement>("#movie_player video");
			const duration = video?.duration ?? 0;
			const currentFrac = duration > 0 && video ? video.currentTime / duration : 0;
			const buffered: [number, number][] = [];
			if (video && duration > 0) {
				for (let i = 0; i < video.buffered.length; i++) {
					buffered.push([video.buffered.start(i) / duration, video.buffered.end(i) / duration]);
				}
			}
			const isBuffered = (frac: number) =>
				buffered.some(([start, end]) => frac > start - 0.02 && frac < end + 0.02);
			let targetFrac = 0.8;
			let bestDistance = -1;
			// Capped at 0.8 so playback after the seek cannot reach the end before the resume is sampled.
			for (let frac = 0.1; frac <= 0.8; frac += 0.05) {
				const distance = Math.abs(frac - currentFrac);
				if (distance >= 0.3 && !isBuffered(frac) && distance > bestDistance) {
					bestDistance = distance;
					targetFrac = frac;
				}
			}
			const startFrac = Math.min(
				0.95,
				Math.max(0.05, targetFrac + (targetFrac < 0.5 ? 0.2 : -0.2))
			);
			return { startFrac, targetFrac };
		})
		.then(async (fracs) => {
			const box = await page.locator(".ytp-progress-bar").boundingBox();
			if (!box) throw new Error("the progress bar has no box to hover");
			return { ...fracs, at: (f: number) => box.x + box.width * f, y: box.y + box.height / 2 };
		});

	// Hover first and prove the preview really shows (and which timestamp it carries).
	await page.mouse.move(at(startFrac), y, { steps: 8 });
	await expect
		.poll(async () => isPreviewVisible(await readPreviewState(page)), { timeout: 10000 })
		.toBe(true);
	const { pillText: hoverPillText } = await readPreviewState(page);
	expect(hoverPillText, "the hover preview must carry a timestamp to preview").toMatch(/\d+:\d{2}/);

	// Drag to the distant spot, drop, and sweep along the bar while the target loads.
	await page.mouse.down();
	await page.mouse.move(at(targetFrac), y, { steps: 18 });
	await page.waitForTimeout(250);
	await page.mouse.up();
	const sweepStartX = at(targetFrac);
	let resumed = false;
	let lastSweepX = sweepStartX;
	let sawBusySeek = false;
	let sawPreviewWhileSeeking = false;
	for (let i = 0; i < 100 && !resumed; i++) {
		lastSweepX = sweepStartX + i * 5;
		await page.mouse.move(lastSweepX, y, { steps: 1 });
		await page.waitForTimeout(SWEEP_STEP_MS);
		const during = await page.evaluate(() => {
			const player = document.getElementById("movie_player");
			const video = document.querySelector<HTMLVideoElement>("#movie_player video");
			const tip = document.querySelector(".ytp-tooltip.ytp-preview");
			return {
				// Paused seeks never engage `buffering-mode` (probed), so `seeking` counts too.
				busy: (player?.classList.contains("buffering-mode") ?? false) || (video?.seeking ?? false),
				tipVisible:
					tip !== null &&
					getComputedStyle(tip).display !== "none" &&
					Number(getComputedStyle(tip).opacity) > 0.5
			};
		});
		sawBusySeek ||= during.busy;
		sawPreviewWhileSeeking ||= during.busy && during.tipVisible;
		resumed = (await hasSeekResumed(page, options.paused ?? false)) && i >= 5;
	}
	expect(resumed, "the dropped seek must finish loading while sweeping").toBe(true);
	// The bug needs moves DURING a real load (probed): without a busy phase with the preview
	// up, the settled reading below would only prove YouTube's fast-seek self-heal.
	expect(sawBusySeek, "the throttled seek must actually take time to load").toBe(true);
	expect(
		sawPreviewWhileSeeking,
		"the preview must show while the seek loads and the pointer sweeps"
	).toBe(true);

	// The pointer now stops moving. Settle past YouTube's buffering-end hide (probed ~270 ms)
	// before reading the state the feature is responsible for.
	await page.waitForTimeout(1200);
	const settled = await readPreviewState(page);

	if (options.expectVisibleAfterResume) {
		await expect
			.poll(async () => isPreviewVisible(await readPreviewState(page)), { timeout: 15000 })
			.toBe(true);
		const afterResume = await readPreviewState(page);
		expect(afterResume.hover, "the hover class must be back without a mouse move").toBe(true);
		expect(
			afterResume.pillText,
			"the restored preview must show the drop position, not the pre-seek hover timestamp"
		).not.toBe(hoverPillText);
	} else {
		expect(
			isPreviewVisible(settled),
			"stock behavior: the preview stays hidden after the seek resumes"
		).toBe(false);
		// Positive control: moving the mouse again restores it, proving the hidden reading
		// above was the bug and not a preview that simply never rendered. The pointer leaves
		// the bar upward and re-enters it, the way a viewer wiggles it back onto the timeline;
		// a few attempts, because YouTube only re-shows the preview on some of these moves.
		let restored = false;
		for (let attempt = 0; attempt < 3 && !restored; attempt++) {
			await page.mouse.move(lastSweepX + attempt * 20, y - 30, { steps: 3 });
			await page.mouse.move(Math.min(lastSweepX + 60 + attempt * 20, at(0.97)), y, {
				steps: 5
			});
			await page.waitForTimeout(800);
			restored = isPreviewVisible(await readPreviewState(page));
		}
		expect(restored, "a real mouse move must restore the preview after the bug hid it").toBe(true);
	}
	await restoreNetwork(networkSession);
}

/**
 * Throttles the network via CDP so a distant seek genuinely buffers (the probe showed the bug
 * needs a slow load: with the segment already buffered YouTube restores the preview on its own
 * within ~1 s and there is nothing to assert). The browser cache is cleared so repeated flows
 * in one test (reload / re-enable cycles) cannot seek into an already-downloaded segment.
 */
async function throttleNetwork(page: Page) {
	const session = await page.context().newCDPSession(page);
	await session.send("Network.enable");
	await session.send("Network.emulateNetworkConditions", {
		downloadThroughput: (THROTTLE_KBPS * 1024) / 8,
		latency: 150,
		offline: false,
		uploadThroughput: -1
	});
	await session.send("Network.clearBrowserCache");
	return session;
}

const assertOn = async (page: Page): Promise<void> => {
	await runDragSeekFlow(page, { expectVisibleAfterResume: true });
};
const assertOff = async (page: Page): Promise<void> => {
	await runDragSeekFlow(page, { expectVisibleAfterResume: false });
};
const subject = { assertOff, assertOn };

test.describe("keepScrubPreviewsVisible", () => {
	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults("keepScrubPreviewsVisible");
	});

	for (const pageType of testPages) {
		test(`keeps the preview visible after a drag-seek resumes on ${pageType}`, async ({ page }) => {
			await enterPage(page, pageType);
			await enableFeature(page, featureKey);
			await assertOn(page);
		});
		test(`leaves the preview hidden after a drag-seek resumes by default on ${pageType}`, async ({
			page
		}) => {
			await verifyDefaults(page, pageType, subject);
		});
		test(`persists after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "keepScrubPreviewsVisible", subject);
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "keepScrubPreviewsVisible", subject);
		});
	}

	// The paused half of the probe: the hide happens at `seeked` with no buffering phase, so
	// the immediate re-dispatch (not the buffering-clear one) is what must restore it.
	test(`keeps the preview visible after a paused drag-seek on ${watch}`, async ({ page }) => {
		await enterPage(page, watch);
		await enableFeature(page, featureKey);
		await runDragSeekFlow(page, { expectVisibleAfterResume: true, paused: true });
	});

	test(`leaves the preview hidden after a paused drag-seek by default on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await disableFeature(page, featureKey);
		await runDragSeekFlow(page, { expectVisibleAfterResume: false, paused: true });
	});

	test("raises no errors on a non-target page", async ({ page }) => {
		test.skip(!hasAuthState() && loginRequiredPages.includes(home), `${home} requires login`);
		await verifyNonTargetSilence(page, home, "keepScrubPreviewsVisible", {});
	});
});
