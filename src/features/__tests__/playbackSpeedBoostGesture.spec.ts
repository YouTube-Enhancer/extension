import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/playbackSpeedBoostGesture/index.metadata";
import { youtubePlayerMaxSpeed } from "@/src/types";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature, setFeatureValue } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { OSD_SELECTOR as osdSelector, readOnScreenDisplayState } from "@/src/utils/_tests/osd";
import { waitForYoutubePlayerReady } from "@/src/utils/_tests/player";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import { expect, test, verifyDefaults } from "@/tests/harness";

const { home, shorts, watch } = pageTypeRecord;
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies) ?? home;

const VIDEO_SELECTOR = "video.html5-main-video";
// One speed step per 10px of horizontal displacement; ten segments at the default 0.25 step is +2.5x.
const DEFAULT_STEP_BOOST = 2.5;
const {
	defaults: { speed: DEFAULT_STEP }
} = metadata;

/**
 * Polls for an expected rate mid-hold while wiggling the pointer between two displacements that
 * compute different speeds: since the mousedown propagation block was removed, YouTube's native
 * hold handling coexists with the gesture and can rewrite the rate after the feature's write (the
 * feature's equality guard then skips a re-write of the same value), so each wiggle leg forces a
 * fresh feature write for the poll to observe.
 */
async function expectHeldRate(
	page: Page,
	endX: number,
	altX: number,
	y: number,
	expected: number
): Promise<void> {
	await expect
		.poll(async () => {
			await page.mouse.move(altX, y);
			await page.mouse.move(endX, y);
			return readRate(page);
		})
		.toBe(expected);
}

async function expectRate(page: Page, expected: number): Promise<void> {
	// Speed writes ride a serialized queue in the feature, so the value lands a tick or two after the
	// last mouse event; polling is required, a synchronous read would race it.
	await expect.poll(() => readRate(page), { timeout: 10000 }).toBe(expected);
}

/**
 * Resolves where to press for a gesture. Shorts stacks several video elements in the DOM, so the press
 * must land on the one actually on screen; the feature itself reads the first video in DOM order via
 * querySelector, which is what readRate checks, so both sides stay on the same element by construction.
 */
async function pressPointOnVideo(page: Page): Promise<{ x: number; y: number }> {
	// The player can still be laying out when the test first looks: a zero-size or off-screen video
	// yields no point, which used to throw on the first sample under load. Keep sampling for a few
	// seconds before giving up; the point conditions themselves are unchanged. 40 attempts instead of
	// 20: gate-coverage-final.log shows this budget expiring pre-drag under 5-worker load (no rate
	// read involved), so the window is load insurance rather than a longer patience for a dead player.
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

test.describe("playbackSpeedBoostGesture", () => {
	// With the feature off nothing may arm, so the observable is a full drag that has to leave the
	// rate exactly where it started.
	const assertOff = async (page: Page) => {
		const baseline = await readRate(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 300, y, { steps: 15 });
		await expect.poll(() => readRate(page), { timeout: 2000 }).toBe(baseline);
		await page.mouse.up();
	};
	const subject = { assertOff };

	for (const pageType of testPages) {
		test(`dragging right boosts the speed and releasing reverts it on ${pageType}`, async ({
			page
		}) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "playbackSpeedBoostGesture.enabled");

			const baseline = await readRate(page);
			// +100px is 10 displacement segments; at the default 0.25 step that is +2.5x.
			const boosted = Number((baseline + 10 * DEFAULT_STEP).toFixed(2));
			expect(boosted - baseline).toBe(DEFAULT_STEP_BOOST);

			// The readiness wait inside navigateToPageType runs before enableFeature, so the
			// config-write/error-watcher reload can re-layout the reel afterwards; wait again
			// right before the press the way the OSD path does (:438). gate-coverage-final.log:
			// budget expired pre-drag, no rate read involved.
			await waitForYoutubePlayerReady(page, pageType);
			const { x, y } = await pressPointOnVideo(page);
			await page.mouse.move(x, y);
			await page.mouse.down();
			await page.mouse.move(x + 100, y, { steps: 10 });
			// The button stays down while asserting: releasing queues the revert to the baseline, which
			// would race (and usually beat) a poll for the boosted value.
			await expectHeldRate(page, x + 100, x + 400, y, boosted);
			await page.mouse.up();
			await expectRate(page, baseline);
			// A late native session-end write (YouTube restoring the rate it snapshot mid-drag,
			// landing after our restore) must not stick: the delayed re-assert puts the
			// baseline back. Simulated twice: once immediately, and once after 2.5s (past the
			// original 1800ms check - the real-Chrome recurrence landed that late).
			await page.evaluate(() => {
				const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
				if (video) video.playbackRate = 2;
			});
			await expectRate(page, baseline);
			await page.waitForTimeout(2500);
			await page.evaluate(() => {
				const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
				if (video) video.playbackRate = 2;
			});
			await expectRate(page, baseline);
		});
		test(`dragging left decays toward the floor speed on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "playbackSpeedBoostGesture.enabled");

			const baseline = await readRate(page);
			// Ten segments at the default 0.25 step overshoot the floor (three reach it), so the speed
			// clamps at the feature's floor instead of going below it. The displacement stays small on
			// purpose: on shorts the player is a narrow centered column, and a -600px drag would leave
			// the viewport, fire the feature's mouseleave end and revert the rate mid-assertion.
			// Same re-layout race as the rightward drag: the readiness wait in navigateToPageType
			// runs before enableFeature, so wait again right before the press (:438 precedent).
			await waitForYoutubePlayerReady(page, pageType);
			const { x, y } = await pressPointOnVideo(page);
			await page.mouse.move(x, y);
			await page.mouse.down();
			await page.mouse.move(x - 100, y, { steps: 10 });
			await expectHeldRate(page, x - 100, x - 10, y, 0.25);
			await page.mouse.up();
			await expectRate(page, baseline);
		});
	}
	test(`does nothing by default on ${watch}`, async ({ page }) => {
		await verifyDefaults(page, watch, subject);
	});
	test(`does not change speed or show OSD without movement on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const baseline = await readRate(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.up();

		await expectRate(page, baseline);
		await expect(page.locator(osdSelector)).not.toBeAttached();
	});
	test(`ignores non-left mouse buttons on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const baseline = await readRate(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down({ button: "right" });
		await page.mouse.move(x + 300, y, { steps: 15 });
		await page.mouse.up({ button: "right" });

		await expectRate(page, baseline);
		await expect(page.locator(osdSelector)).not.toBeAttached();
	});
	test(`speed remains unchanged for strictly vertical drag on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const { x, y } = await pressPointOnVideo(page);
		const baseline = await readRate(page);

		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x, y - 200, { steps: 10 });

		await expectRate(page, Number(baseline.toFixed(2)));
		await page.mouse.up();
	});
	test(`survives a full page reload on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const baseline = await readRate(page);
		const boosted = Number((baseline + 10 * DEFAULT_STEP).toFixed(2));
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 100, y, { steps: 10 });
		await expectHeldRate(page, x + 100, x + 400, y, boosted);
		await page.mouse.up();

		await page.reload();
		await navigateToPageType(page, watch);
		await expectRate(page, baseline);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 100, y, { steps: 10 });
		await expectHeldRate(page, x + 100, x + 400, y, boosted);
		await page.mouse.up();
	});
	test(`re-applies after disable then re-enable on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const baseline = await readRate(page);
		const boosted = Number((baseline + 10 * DEFAULT_STEP).toFixed(2));
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 100, y, { steps: 10 });
		await expectHeldRate(page, x + 100, x + 400, y, boosted);
		await page.mouse.up();
		await expectRate(page, baseline);

		await disableFeature(page, "playbackSpeedBoostGesture.enabled");
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 300, y, { steps: 15 });
		await page.mouse.up();
		await expect.poll(() => readRate(page), { timeout: 2000 }).toBe(baseline);

		await enableFeature(page, "playbackSpeedBoostGesture.enabled");
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 100, y, { steps: 10 });
		await expectHeldRate(page, x + 100, x + 400, y, boosted);
		await page.mouse.up();
	});
	test(`suppresses the click that trails a completed drag on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const pausedBefore = await readPaused(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 50, y, { steps: 5 });
		await page.mouse.up();
		// The browser fires its own click for that down/up pair; the feature suppresses it so the drag
		// does not also toggle playback. Give the toggle a moment to show up if suppression broke.
		await page.waitForTimeout(300);
		expect(await readPaused(page)).toBe(pausedBefore);

		// Once the suppression window has expired a plain click toggles normally, proving the click
		// path itself works and only the trailing click was swallowed.
		await page.mouse.click(x, y);
		await expect.poll(() => readPaused(page), { timeout: 5000 }).toBe(!pausedBefore);
	});
	test(`does not suppress the next click when the drag ends off the player on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const pausedBefore = await readPaused(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 100, y, { steps: 10 });
		// Release well above the player, so the feature skips the click suppression.
		await page.mouse.move(x, y - 200);
		await page.mouse.up();
		// The next click is immediate: an off-player release must not start the suppression window.
		await page.mouse.click(x, y);
		await expect.poll(() => readPaused(page), { timeout: 5000 }).toBe(!pausedBefore);
	});
	test(`ignores drags that start on the player controls on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const baseline = await readRate(page);
		const box = await page.locator(VIDEO_SELECTOR).boundingBox();
		if (!box) throw new Error("video element has no bounding box");

		// Press inside the controls chrome at the very bottom of the player: excluded surface, so no
		// gesture arms. The drag may seek the video, which is fine; only the speed must not change.
		await page.mouse.move(box.x + box.width / 2, box.y + box.height - 10);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2 + 200, box.y + box.height - 10, { steps: 10 });
		await page.mouse.up();
		await expect.poll(() => readRate(page), { timeout: 2000 }).toBe(baseline);
	});
	test(`follows live changes to the speed step setting on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");
		await setFeatureValue(page, "playbackSpeedBoostGesture.speed", 0.5);

		const baseline = await readRate(page);
		// +20px is 2 segments; at the new 0.5 step that is +1x, which would be +0.5x at the default.
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 20, y, { steps: 5 });
		await expectHeldRate(page, x + 20, x + 320, y, Number((baseline + 2 * 0.5).toFixed(2)));
		await page.mouse.up();
	});
	test(`clamps the boosted speed at the ceiling on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const baseline = await readRate(page);
		const box = await page.locator(VIDEO_SELECTOR).boundingBox();
		if (!box) throw new Error("video element has no bounding box");

		// The press must start on the player, but the drag can travel past its right edge; far enough
		// to blow through the ceiling so the only stable expectation is the clamp itself.
		const y = box.y + box.height * 0.35;
		await page.mouse.move(box.x + 20, y);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width + 500, y, { steps: 25 });
		// The away-leg sits near the drag's start: a displacement that computes a low speed, so
		// every wiggle tick produces two genuinely different writes (low, then clamped at the
		// ceiling) instead of two identical ceiling writes the feature's equality guard skips.
		await expectHeldRate(page, box.x + box.width + 500, box.x + 120, y, youtubePlayerMaxSpeed);
		await page.mouse.up();
		await expectRate(page, baseline);
	});
	test(`clamps a near-ceiling starting speed without overshooting on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");
		await page.evaluate(() => {
			const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
			if (!video) throw new Error("no video element found");
			video.playbackRate = 15.5;
		});

		const baseline = await readRate(page);
		expect(baseline).toBe(15.5);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 100, y, { steps: 10 });
		// The away-leg drags left instead: 15.5 minus ten steps is still far below the ceiling, so
		// the two legs write genuinely different values while the button is held.
		await expectHeldRate(page, x + 100, x - 100, y, youtubePlayerMaxSpeed);
		await page.mouse.up();
		await expectRate(page, baseline);
	});
	test(`reverts the speed when the window loses focus mid-drag on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const baseline = await readRate(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 100, y, { steps: 10 });
		await expectHeldRate(
			page,
			x + 100,
			x + 400,
			y,
			Number((baseline + 10 * DEFAULT_STEP).toFixed(2))
		);

		await page.evaluate(() => window.dispatchEvent(new Event("blur")));
		await expectRate(page, baseline);
		await page.mouse.up();
	});
	test(`lets YouTube's native press-and-hold 2x engage on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		const baseline = await readRate(page);
		// The mousedown propagation block was removed, so the feature no longer suppresses
		// YouTube's own hold-for-2x: the native timer runs and the rate lifts to 2 while held.
		// (This assumes the account has the native behavior on, which the standard test profile
		// does; the revert after release must hold either way.)
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.waitForTimeout(800);
		expect(await readRate(page)).toBe(2);
		await page.mouse.up();
		await expect.poll(() => readRate(page), { timeout: 2000 }).toBe(baseline);
	});
	// The native hold badge always announces YouTube's own 2x; while a drag drives the speed,
	// the feature hides it from the press itself (no flash of the stale "2x" when the pill
	// spawns) and the center OSD is the drag speed readout. Dec 2026 user direction: hide the
	// pill aggressively rather than mimicking it with a synthetic one.
	test(`hides the native hold badge while dragging on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");
		await waitForYoutubePlayerReady(page, watch);

		const baseline = await readRate(page);
		const boosted = Number((baseline + 10 * DEFAULT_STEP).toFixed(2));
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 100, y, { steps: 10 });
		await expect
			.poll(() =>
				page.evaluate(() =>
					document.body.classList.contains("yte-playback-speed-boost-gesture-active")
				)
			)
			.toBe(true);
		await expect(page.locator(".ytp-unified-seek-wrapper")).toBeHidden();
		await expectHeldRate(page, x + 100, x + 400, y, boosted);
		// Well past the pill's spawn window the badge is still hidden (not just pre-spawn).
		await expect(page.locator(".ytp-unified-seek-wrapper")).toBeHidden();
		await page.mouse.up();
		await expectRate(page, baseline);
		await expect
			.poll(() =>
				page.evaluate(() =>
					document.body.classList.contains("yte-playback-speed-boost-gesture-active")
				)
			)
			.toBe(false);
	});

	test(`keeps working after a visit to a non-target page on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");

		// There is no player on the non-target page to observe a gesture against, so the meaningful
		// assertion is the re-arm: leaving and re-entering a target page must not kill the listeners.
		await navigateToPageType(page, nonTargetPage);
		await navigateToPageType(page, watch);

		const baseline = await readRate(page);
		const { x, y } = await pressPointOnVideo(page);
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 100, y, { steps: 10 });
		await expectHeldRate(
			page,
			x + 100,
			x + 400,
			y,
			Number((baseline + 10 * DEFAULT_STEP).toFixed(2))
		);
		await page.mouse.up();
	});

	test.describe("On-Screen Display (OSD)", () => {
		for (const pageType of [watch, shorts]) {
			test(`OSD text is painted during a drag on ${pageType}`, async ({ page }) => {
				await navigateToPageType(page, pageType);
				await enableFeature(page, "playbackSpeedBoostGesture.enabled");

				await expect(page.locator(osdSelector)).not.toBeAttached();

				// The reel is still laying out its video when the first probe runs under load, so wait for
				// the player instead of hoping the 10 s press-point window outlasts it.
				await waitForYoutubePlayerReady(page, pageType);
				const { x, y } = await pressPointOnVideo(page);
				await page.mouse.move(x, y);
				await page.mouse.down();
				await page.mouse.move(x + 100, y, { steps: 10 });

				await expect
					.poll(async () => {
						const state = await readOnScreenDisplayState(page);
						return state?.painted ?? 0;
					})
					.toBeGreaterThan(0);

				await page.mouse.up();
			});
		}

		test(`re-arms the gesture when navigating between watch and shorts`, async ({ page }) => {
			await navigateToPageType(page, watch);
			await enableFeature(page, "playbackSpeedBoostGesture.enabled");

			for (const pageType of [watch, shorts]) {
				await navigateToPageType(page, pageType);
				const baseline = await readRate(page);
				const { x, y } = await pressPointOnVideo(page);
				await page.mouse.move(x, y);
				await page.mouse.down();
				await page.mouse.move(x + 100, y, { steps: 10 });
				await expectHeldRate(
					page,
					x + 100,
					x + 400,
					y,
					Number((baseline + 10 * DEFAULT_STEP).toFixed(2))
				);
				await page.mouse.up();
				await expectRate(page, baseline);
			}
		});
	});
});
