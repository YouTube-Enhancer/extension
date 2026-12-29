import type { Page } from "@playwright/test";

import type { Nullable } from "@/src/types";

import { metadata } from "@/src/features/stopShortsAtEnd/index.metadata";
import { expectToStay } from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { resolvePageTypes } from "@/src/utils/_tests/utils";
import { expect, test, verifyNonTargetSilence, verifyReloadPersistence } from "@/tests/harness";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const { shorts, watch } = pageTypeRecord;

/**
 * Polls until the video restarts near zero after having been observed near the end, which is the loop
 * happening. Samples are taken directly (not through expect.poll) so the short restarted window is
 * not stepped over between polls.
 */
async function expectLoopRestart(page: Page): Promise<void> {
	let sawNearEnd = false;
	const end = Date.now() + 20_000;
	while (Date.now() < end) {
		const { d, t } = await readVideoState(page);
		if (d > 0 && t > d - 2.5) sawNearEnd = true;
		if (sawNearEnd && t < 0.3) return;
		await page.waitForTimeout(100);
	}
	throw new Error("Short did not loop back to the start after reaching the end");
}

async function expectStopped(page: Page): Promise<void> {
	await expect.poll(() => readStopped(page), { timeout: 15_000 }).toBe(true);
}

function getShortId(url: string): Nullable<string> {
	const match = url.match(/shorts\/([^/?]+)/);
	return match?.[1] ?? null;
}

async function readStopped(page: Page): Promise<boolean> {
	const { d, paused, t } = await readVideoState(page);
	return paused === true && d > 0 && t >= d - 0.5;
}

async function readVideoState(page: Page): Promise<{ d: number; paused: boolean; t: number }> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
		if (!video) return { d: 0, paused: false, t: 0 };
		return { d: video.duration, paused: video.paused, t: video.currentTime };
	});
}

async function seekNearEnd(page: Page): Promise<void> {
	await page.evaluate(async () => {
		const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
		let video: Nullable<HTMLVideoElement> = null;
		for (let i = 0; i < 100; i++) {
			video = document.querySelector<HTMLVideoElement>("#shorts-player video");
			if (video && Number.isFinite(video.duration) && video.duration > 5) break;
			await delay(100);
		}
		if (!video || !Number.isFinite(video.duration) || video.duration <= 5) return;
		video.currentTime = video.duration - 2;
		if (video.paused) await video.play().catch(() => undefined);
	});
}

test(`enabling on ${watch}, a non-target page, leaves the player alone`, async ({ page }) => {
	await verifyNonTargetSilence(page, watch, "stopShortsAtEnd");
});

test.describe("stopShortsAtEnd", () => {
	const assertOn = async (page: Page) => {
		await seekNearEnd(page);
		await expectStopped(page);
	};
	const subject = { assertOn };

	for (const pageType of testPages) {
		test(`should stop a Short at its end when enabled on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "stopShortsAtEnd.enabled");
			await seekNearEnd(page);
			await expectStopped(page);
			await expectToStay(() => readStopped(page), true, { durationMs: 3000, page });
		});
		test(`should loop a Short at its end by default on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await seekNearEnd(page);
			await expectLoopRestart(page);
		});
		test(`should persist stopping at end after full page reload on ${pageType}`, async ({
			page
		}) => {
			await verifyReloadPersistence(page, pageType, "stopShortsAtEnd", subject);
		});
	}

	test(`stop at end wins over shortsAutoScroll when both are enabled on ${shorts}`, async ({
		page
	}) => {
		test.setTimeout(120_000);
		await navigateToPageType(page, shorts);
		await enableFeature(page, "shortsAutoScroll.enabled");
		await enableFeature(page, "stopShortsAtEnd.enabled");
		const initialId = getShortId(page.url());
		await seekNearEnd(page);
		await expectStopped(page);
		// The stopped last frame has to hold and the Short has to stay put: shortsAutoScroll only
		// advances on a restart sample, which a video paused at its end never produces.
		await expectToStay(
			async () => (await readStopped(page)) && getShortId(page.url()) === initialId,
			true,
			{ durationMs: 6000, page }
		);
	});

	test(`should resume and stop again after the user plays past a stop on ${shorts}`, async ({
		page
	}) => {
		test.setTimeout(120_000);
		await navigateToPageType(page, shorts);
		await enableFeature(page, "stopShortsAtEnd.enabled");
		await seekNearEnd(page);
		await expectStopped(page);
		await page.evaluate(async () => {
			const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
			await video?.play().catch(() => undefined);
		});
		await expectLoopRestart(page);
		// The restart proves the stop guard reset on play; seeking near the end again proves the
		// feature stops a second time instead of staying discharged after the first stop.
		await seekNearEnd(page);
		await expectStopped(page);
	});
});
