import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/doubleClickLikeShorts/index.metadata";
import { expectToStay } from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { resolvePageTypes } from "@/src/utils/_tests/utils";
import { expect, test, verifyNonTargetSilence, verifyReloadPersistence } from "@/tests/harness";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const { watch } = pageTypeRecord;

async function doubleClickVideo(page: Page): Promise<void> {
	const box = await page.locator("#shorts-player").boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;
	await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
}

async function ensurePaused(page: Page): Promise<void> {
	if ((await readPaused(page)) !== true) {
		const box = await page.locator("#shorts-player").boundingBox();
		expect(box).not.toBeNull();
		if (!box) return;
		await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	}
	await expectPaused(page, true);
}

async function ensurePlaying(page: Page): Promise<void> {
	if ((await readPaused(page)) !== false) {
		await page.evaluate(async () => {
			const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
			await video?.play().catch(() => undefined);
		});
	}
	await expectPaused(page, false);
}

async function expectLiked(page: Page, desired: boolean): Promise<void> {
	await expect.poll(async () => readLikedRaw(page), { timeout: 15_000 }).toBe(desired);
}

async function expectPaused(page: Page, desired: boolean): Promise<void> {
	await expect.poll(async () => readPaused(page), { timeout: 15_000 }).toBe(desired);
}

function likeButton(page: Page) {
	return page.locator("like-button-view-model button").first();
}

async function readLiked(page: Page): Promise<boolean> {
	await expect(likeButton(page)).toBeAttached({ timeout: 30_000 });
	return (await likeButton(page).getAttribute("aria-pressed")) === "true";
}

async function readLikedRaw(page: Page): Promise<boolean> {
	return (await likeButton(page).getAttribute("aria-pressed")) === "true";
}

async function readPaused(page: Page): Promise<boolean | null> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
		return video ? video.paused : null;
	});
}

async function readPlaybackEvents(page: Page): Promise<string[]> {
	return page.evaluate(
		() => (window as unknown as { __playbackEvents?: string[] }).__playbackEvents ?? []
	);
}

async function recordPlaybackEvents(page: Page): Promise<void> {
	await page.evaluate(() => {
		const w = window as unknown as { __playbackEvents?: string[] };
		w.__playbackEvents = [];
		const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
		video?.addEventListener("pause", () => w.__playbackEvents?.push("pause"));
		video?.addEventListener("play", () => w.__playbackEvents?.push("play"));
	});
}

async function setLiked(page: Page, desired: boolean): Promise<void> {
	if ((await readLiked(page)) !== desired) {
		await likeButton(page).click();
		await expectLiked(page, desired);
	}
}

test(`enabling on ${watch}, a non-target page, leaves the player alone`, async ({ page }) => {
	await verifyNonTargetSilence(page, watch, "doubleClickLikeShorts");
});

test.describe("doubleClickLikeShorts", () => {
	const assertOn = async (page: Page) => {
		await setLiked(page, false);
		await ensurePlaying(page);
		await doubleClickVideo(page);
		await expectLiked(page, true);
	};
	const subject = { assertOn };

	for (const pageType of testPages) {
		test(`likes a Short on double-click when enabled on ${pageType}`, async ({ page }) => {
			test.setTimeout(120_000);
			await navigateToPageType(page, pageType);
			const initialLiked = await readLiked(page);
			try {
				await setLiked(page, false);
				await ensurePlaying(page);
				await enableFeature(page, "doubleClickLikeShorts.enabled");
				await doubleClickVideo(page);
				await expectLiked(page, true);
				// The heart feedback spawns with the like and removes itself when the float ends.
				await expect
					.poll(() => page.locator(".yte-double-click-like-heart").count(), {
						timeout: 15_000
					})
					.toBe(1);
				// The heart must actually paint, not just exist in the DOM: a missing style flush
				// before its transition made it invisible in the recorded clip (Dec 2026).
				await expect
					.poll(
						() =>
							page.evaluate(() => {
								const heart = document.querySelector<HTMLElement>(".yte-double-click-like-heart");
								if (!heart) return null;
								const rect = heart.getBoundingClientRect();
								const opacity = Number(getComputedStyle(heart).opacity);
								return rect.width > 0 && opacity > 0.2;
							}),
						{ timeout: 5000 }
					)
					.toBe(true);
				await expect
					.poll(() => page.locator(".yte-double-click-like-heart").count(), {
						timeout: 5000
					})
					.toBe(0);
				await expectPaused(page, false);
			} finally {
				await setLiked(page, initialLiked);
			}
		});
		test(`manual unlike click works in the same load after a double-click like on ${pageType}`, async ({
			page
		}) => {
			test.setTimeout(120_000);
			await navigateToPageType(page, pageType);
			const initialLiked = await readLiked(page);
			try {
				await setLiked(page, false);
				await ensurePlaying(page);
				await enableFeature(page, "doubleClickLikeShorts.enabled");
				await doubleClickVideo(page);
				await expectLiked(page, true);
				// The feature likes out-of-band via the Innertube API and syncs the page entity store;
				// a manual click on the like button must therefore unlike (removelike) in one click,
				// not re-like against a lagging internal INDIFFERENT status.
				await likeButton(page).click();
				await expectLiked(page, false);
			} finally {
				await setLiked(page, initialLiked);
			}
		});
		test(`double-click likes without toggling playback on ${pageType}`, async ({ page }) => {
			test.setTimeout(120_000);
			await navigateToPageType(page, pageType);
			const initialLiked = await readLiked(page);
			try {
				await setLiked(page, false);
				await ensurePlaying(page);
				await enableFeature(page, "doubleClickLikeShorts.enabled");
				await recordPlaybackEvents(page);
				await doubleClickVideo(page);
				await expectLiked(page, true);
				// Past the held-click window: the claimed first click must not replay its toggle
				// either, so no pause/play event may have fired for the whole gesture.
				await page.waitForTimeout(900);
				expect(await readPlaybackEvents(page)).toEqual([]);
				await expectPaused(page, false);
			} finally {
				await setLiked(page, initialLiked);
			}
		});
		test(`single click still toggles playback after the held window on ${pageType}`, async ({
			page
		}) => {
			test.setTimeout(120_000);
			await navigateToPageType(page, pageType);
			const initialLiked = await readLiked(page);
			try {
				await setLiked(page, false);
				await ensurePlaying(page);
				await enableFeature(page, "doubleClickLikeShorts.enabled");
				await recordPlaybackEvents(page);
				const box = await page.locator("#shorts-player").boundingBox();
				expect(box).not.toBeNull();
				if (!box) return;
				await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
				await expect
					.poll(async () => (await readPlaybackEvents(page)).join(","), { timeout: 15_000 })
					.toBe("pause");
				await expectPaused(page, true);
				await expectToStay(async () => readLikedRaw(page), false, {
					durationMs: 2000,
					page
				});
			} finally {
				await setLiked(page, initialLiked);
			}
		});
		test(`does not unlike an already-liked Short on double-click on ${pageType}`, async ({
			page
		}) => {
			test.setTimeout(120_000);
			await navigateToPageType(page, pageType);
			const initialLiked = await readLiked(page);
			try {
				await setLiked(page, true);
				await enableFeature(page, "doubleClickLikeShorts.enabled");
				await doubleClickVideo(page);
				await expectToStay(async () => readLikedRaw(page), true, { durationMs: 3000, page });
			} finally {
				await setLiked(page, initialLiked);
			}
		});
		test(`keeps a paused Short paused on double-click on ${pageType}`, async ({ page }) => {
			test.setTimeout(120_000);
			await navigateToPageType(page, pageType);
			const initialLiked = await readLiked(page);
			try {
				await setLiked(page, false);
				await ensurePaused(page);
				await enableFeature(page, "doubleClickLikeShorts.enabled");
				await doubleClickVideo(page);
				await expectLiked(page, true);
				await expectPaused(page, true);
			} finally {
				await setLiked(page, initialLiked);
			}
		});
		test(`does not like on double-click by default on ${pageType}`, async ({ page }) => {
			test.setTimeout(120_000);
			await navigateToPageType(page, pageType);
			const initialLiked = await readLiked(page);
			try {
				await setLiked(page, false);
				await disableFeature(page, "doubleClickLikeShorts.enabled");
				await doubleClickVideo(page);
				await expectToStay(async () => readLikedRaw(page), false, { durationMs: 3000, page });
			} finally {
				await setLiked(page, initialLiked);
			}
		});
		test(`should persist double-click like after full page reload on ${pageType}`, async ({
			page
		}) => {
			test.setTimeout(180_000);
			await navigateToPageType(page, pageType);
			const initialLiked = await readLiked(page);
			try {
				await verifyReloadPersistence(page, pageType, "doubleClickLikeShorts", subject);
			} finally {
				await setLiked(page, initialLiked);
			}
		});
	}
});
