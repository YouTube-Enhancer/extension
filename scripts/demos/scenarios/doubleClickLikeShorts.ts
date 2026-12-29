import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/** A real double-click at the `#shorts-player` centre (the spec's proven gesture). */
async function doubleClickVideo(page: Page): Promise<void> {
	const box = await page.locator("#shorts-player").boundingBox();
	if (!box) throw new Error("the shorts player has no box to double-click");
	await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
}

/**
 * Starts real playback through the element, then polls until it is actually running. The play()
 * promise itself is not awaited: on the shorts fixture under recording it never settles (the
 * reason shortsAutoScroll carries skipPlaybackCheck), so the paused flag poll is the gate.
 */
async function ensurePlaying(page: Page): Promise<void> {
	if ((await readPaused(page)) !== false) {
		await page.evaluate(() => {
			const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
			void video?.play().catch(() => undefined);
		});
	}
	await expect.poll(async () => readPaused(page), { timeout: 15_000 }).toBe(false);
}

/** The Shorts like button (probed element carrying `aria-pressed` in the spec). */
function likeButton(page: Page) {
	return page.locator("like-button-view-model button").first();
}

/** The settled like state: wait for the button, then read `aria-pressed`. */
async function readLiked(page: Page): Promise<boolean> {
	await expect(likeButton(page)).toBeAttached({ timeout: 30_000 });
	return (await likeButton(page).getAttribute("aria-pressed")) === "true";
}

/** One sample of the like state, for polling (the button is settled by `readLiked` first). */
async function readLikedRaw(page: Page): Promise<boolean> {
	return (await likeButton(page).getAttribute("aria-pressed")) === "true";
}

/** The real `#shorts-player video` paused flag (null until the element exists). */
async function readPaused(page: Page): Promise<boolean | null> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
		return video ? video.paused : null;
	});
}

/** Drives the like button to `desired` with a real click and polls until it lands (setup only). */
async function setLiked(page: Page, desired: boolean): Promise<void> {
	if ((await readLiked(page)) !== desired) {
		await likeButton(page).click();
		await expect.poll(async () => readLikedRaw(page), { timeout: 15_000 }).toBe(desired);
	}
}

/**
 * Double-click to like a Short: a real double-click at the player centre
 * likes via the API, flips `aria-pressed` on `like-button-view-model
 * button`, spawns a `.yte-double-click-like-heart` that removes itself
 * about 0.85 s later, and leaves playback untouched (all probed in the
 * feature spec). The like state is never assumed (the signed-in test
 * profile has this fixture liked on some runs), so the run records it,
 * resets to unliked, and restores it afterwards: an account write that
 * undoes itself, hence `requiresAuth`.
 */
export const doubleClickLikeShorts: DemoScenario = {
	caption: "Double-click to like a Short",
	featureId: "doubleClickLikeShorts",
	id: "doubleClickLikeShorts",
	pageType: "shorts",
	requiresAuth: true,
	run: async (page) => {
		const initialLiked = await readLiked(page);
		await setLiked(page, false);
		await ensurePlaying(page);
		await enableFeature(page, "doubleClickLikeShorts.enabled");

		await showCaption(page, "Double-click the video to like it");
		await doubleClickVideo(page);
		// Gates: the like landed (aria-pressed), the heart feedback spawned,
		// and playback kept running (the double-click never toggles it).
		await expect.poll(async () => readLikedRaw(page), { timeout: 15_000 }).toBe(true);
		await expect
			.poll(() => page.locator(".yte-double-click-like-heart").count(), { timeout: 15_000 })
			.toBeGreaterThanOrEqual(1);
		await expect.poll(async () => readPaused(page), { timeout: 15_000 }).toBe(false);

		// Trailing beat: the narration needs its window past the gates.
		await page.waitForTimeout(2600);
		await hideCaption(page);

		// Cleanup (off camera): put the account back where it started.
		await setLiked(page, initialLiked);
	},
	siteKey: "double-click-to-like-shorts",
	// A real play() on the shorts fixture never settles under recording (see ensurePlaying);
	// the paused-flag poll inside the run is the playback gate instead.
	skipPlaybackCheck: true
};
