import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/playbackHoldSpeed/index.metadata";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setFeatureValue } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { readOnScreenDisplayState } from "@/src/utils/_tests/osd";
import { resolveNonTargetPage } from "@/src/utils/_tests/utils";
import { expect, test } from "@/tests/harness";

const { home, watch } = pageTypeRecord;
const nonTargetPage = resolveNonTargetPage(metadata.dependencies) ?? home;

const VIDEO_SELECTOR = "video.html5-main-video";

/** Starts playback explicitly rather than assuming the fixture autoplays (holds only apply while playing). */
async function ensurePlaying(page: Page): Promise<void> {
	await page.evaluate(async () => {
		const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
		if (video?.paused) await video.play().catch(() => undefined);
	});
	await expect.poll(() => readPaused(page), { timeout: 10000 }).toBe(false);
}

/**
 * Resolves where to press for a hold. Shorts stacks several video elements in the DOM, so the press
 * must land on the one actually on screen; the feature itself reads the first video in DOM order via
 * querySelector, which is what readRate checks, so both sides stay on the same element by construction.
 */
async function pressPointOnVideo(page: Page): Promise<{ x: number; y: number }> {
	// The player can still be laying out when the test first looks: a zero-size or off-screen video
	// yields no point, which used to throw on the first sample under load. Keep sampling for a few
	// seconds before giving up; the point conditions themselves are unchanged.
	for (let attempt = 0; attempt < 40; attempt++) {
		const point = await page.evaluate((selector) => {
			const videos = Array.from(document.querySelectorAll<HTMLVideoElement>(selector));
			for (const video of videos) {
				const rect = video.getBoundingClientRect();
				const { bottom, height, left, top, width } = rect;
				const x = left + width / 2;
				const y = top + height * 0.35;
				if (
					height > 0 &&
					width > 0 &&
					bottom > 0 &&
					top < window.innerHeight &&
					x >= 0 &&
					x <= window.innerWidth &&
					y >= 0 &&
					y <= window.innerHeight
				)
					return { x, y };
			}
			return null;
		}, VIDEO_SELECTOR);
		if (point) return point;
		await page.waitForTimeout(250);
	}
	throw new Error("no video element has a press point in the viewport");
}

async function readPaused(page: Page): Promise<boolean> {
	return await page.evaluate(
		(selector) => document.querySelector<HTMLVideoElement>(selector)?.paused ?? true,
		VIDEO_SELECTOR
	);
}

async function readRate(page: Page): Promise<number> {
	return await page.evaluate((selector) => {
		const video = document.querySelector<HTMLVideoElement>(selector);
		if (!video) return Number.NaN;
		const { playbackRate } = video;
		return playbackRate;
	}, VIDEO_SELECTOR);
}

test.describe("playbackHoldSpeed", () => {
	test(`lets YouTube's native press-and-hold 2x engage by default on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);

		const baseline = await readRate(page);
		// With the feature off nothing may arm: the native timer runs and the rate lifts to 2 while
		// held, then reverts on release. (Assumes the account has the native behavior on, which the
		// standard test profile does.)
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.waitForTimeout(800);
		expect(await readRate(page)).toBe(2);
		await page.mouse.up();
		await expect.poll(() => readRate(page), { timeout: 2000 }).toBe(baseline);
	});

	test(`press-and-hold applies the configured hold speed and release restores it on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackHoldSpeed.enabled");
		await setFeatureValue(page, "playbackHoldSpeed.holdSpeed", 3.5);
		await ensurePlaying(page);

		const baseline = await readRate(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		// Stationary hold: YouTube's native delay (~500 ms to 2x) passes, then the feature's timer
		// overwrites the rate with the configured hold speed for the rest of the hold.
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(3.5);
		await expect
			.poll(async () => (await readOnScreenDisplayState(page))?.painted ?? 0)
			.toBeGreaterThan(0);
		// YouTube's native hold badge always announces its own 2x; the feature overwrites its
		// text with the configured speed instead of hiding it (probed: YouTube never rewrites
		// the text during the session), so the pill itself reads the truth.
		await expect
			.poll(
				() =>
					page.evaluate(
						() => document.querySelector(".ytp-unified-seek-text")?.textContent?.trim() ?? null
					),
				{ timeout: 10000 }
			)
			.toBe("3.5x");
		await expect(page.locator(".ytp-unified-seek-wrapper")).toBeVisible();
		// The OSD readout must stay up for the whole hold, not fade out after the manager's hide
		// time while the pointer sits still (Dec 2026 user report): wait past the fade, still
		// holding, and require it painted again.
		await page.waitForTimeout(2500);
		await expect
			.poll(async () => (await readOnScreenDisplayState(page))?.painted ?? 0)
			.toBeGreaterThan(0);
		// A late native write (YouTube's hold timer landing after ours in some browsers) must not
		// win: the hold re-asserts the configured speed on its refresh tick.
		await page.evaluate(() => {
			const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
			if (video) video.playbackRate = 2;
		});
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(3.5);
		await page.mouse.up();
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(baseline);
		// Same late-write guard as the drag gesture: a native session-end write landing after
		// our restore must not stick at 2x - simulated again after 2.5s (past the original
		// 1800ms check) for the real-Chrome recurrence.
		await page.evaluate(() => {
			const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
			if (video) video.playbackRate = 2;
		});
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(baseline);
		await page.waitForTimeout(2500);
		await page.evaluate(() => {
			const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
			if (video) video.playbackRate = 2;
		});
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(baseline);
	});

	test(`press-and-hold can slow playback below 1x on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackHoldSpeed.enabled");
		await setFeatureValue(page, "playbackHoldSpeed.holdSpeed", 0.5);
		await ensurePlaying(page);

		const baseline = await readRate(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(0.5);
		await page.mouse.up();
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(baseline);
	});

	test(`a quick click changes no speed and still toggles playback on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackHoldSpeed.enabled");
		await setFeatureValue(page, "playbackHoldSpeed.holdSpeed", 3.5);

		const baseline = await readRate(page);
		const pausedBefore = await readPaused(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.up();

		// The hold timer never fired, so the native click toggle is the only effect.
		await expect.poll(() => readPaused(page), { timeout: 5000 }).toBe(!pausedBefore);
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(baseline);
	});

	test(`moving the pointer before the hold delay cancels the hold on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackHoldSpeed.enabled");
		await setFeatureValue(page, "playbackHoldSpeed.holdSpeed", 3.5);
		await ensurePlaying(page);

		const baseline = await readRate(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		// Past the 10px hold threshold well before the timer fires: the hold must never land while
		// held. (Sub-threshold jitter under 10px deliberately does not cancel - real pointers
		// jitter more than that during a stationary hold.) The hold-duration wait is the point
		// here - it spans where the cancelled timer would have fired.
		await page.mouse.move(x + 15, y, { steps: 3 });
		await page.waitForTimeout(1200);
		expect(await readRate(page)).not.toBe(3.5);
		// The cancelled hold hands the badge back to YouTube's native text.
		await expect
			.poll(
				() =>
					page.evaluate(
						() => document.querySelector(".ytp-unified-seek-text")?.textContent?.trim() ?? null
					),
				{ timeout: 10000 }
			)
			.toBe("2x");
		await page.mouse.up();
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(baseline);
	});

	test(`keeps working after a visit to a non-target page on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackHoldSpeed.enabled");
		await setFeatureValue(page, "playbackHoldSpeed.holdSpeed", 3.5);

		// There is no player on the non-target page to observe a hold against, so the meaningful
		// assertion is the re-arm: leaving and re-entering a target page must not kill the listeners.
		await navigateToPageType(page, nonTargetPage);
		await navigateToPageType(page, watch);
		await ensurePlaying(page);

		const baseline = await readRate(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(3.5);
		await page.mouse.up();
		await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(baseline);
	});
});
