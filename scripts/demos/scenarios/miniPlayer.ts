import type { Page } from "@playwright/test";

import {
	MINI_PLAYER_ACTIVE_CLASS,
	MINI_PLAYER_CONTENT_ID,
	MINI_PLAYER_OVERLAY_ID,
	MINI_PLAYER_SENTINEL_ID
} from "@/src/features/miniPlayer/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * The spec's "mini is up": html class, the real player moved inside the overlay, overlay shown.
 */
export async function expectMiniPlayerActive(page: Page): Promise<void> {
	await expect(page.locator("html")).toHaveClass(new RegExp(MINI_PLAYER_ACTIVE_CLASS), {
		timeout: 15_000
	});
	await expect(
		page.locator(`#${MINI_PLAYER_OVERLAY_ID} #${MINI_PLAYER_CONTENT_ID} div#movie_player`)
	).toBeAttached({ timeout: 15_000 });
	await expect(page.locator(`#${MINI_PLAYER_OVERLAY_ID}`)).toHaveCSS("display", "block");
}

/**
 * The spec's scroll: keep going until the geometry the feature's
 * IntersectionObserver reads says "player gone, comments on screen".
 */
export async function scrollCommentsIntoView(page: Page): Promise<void> {
	await expect
		.poll(
			() =>
				page.evaluate((sentinelId) => {
					const comments =
						document.querySelector("ytd-comments") ?? document.querySelector("#comments");
					const sentinel = document.getElementById(sentinelId);
					if (!comments || !sentinel) return false;
					comments.scrollIntoView({ block: "start" });
					const sentinelBounds = sentinel.getBoundingClientRect();
					const commentBounds = comments.getBoundingClientRect();
					const sentinelVisible =
						sentinelBounds.bottom > 0 && sentinelBounds.top < window.innerHeight;
					const commentsVisible =
						commentBounds.bottom > 0 && commentBounds.top < window.innerHeight;
					return !sentinelVisible && commentsVisible;
				}, MINI_PLAYER_SENTINEL_ID),
			{ intervals: [250], timeout: 15_000 }
		)
		.toBe(true);
}

/** The overlay's current box. */
async function readBox(page: Page): Promise<{ height: number; width: number }> {
	return page.evaluate((overlayId) => {
		const overlay = document.getElementById(overlayId);
		if (!overlay) return { height: -1, width: -1 };
		const style = getComputedStyle(overlay);
		return {
			height: Number.parseFloat(style.height),
			width: Number.parseFloat(style.width)
		};
	}, MINI_PLAYER_OVERLAY_ID);
}

/** The overlay's current placement transform. */
async function readTransform(page: Page): Promise<string> {
	return page.evaluate((overlayId) => {
		const overlay = document.getElementById(overlayId);
		return overlay ? getComputedStyle(overlay).transform : "absent";
	}, MINI_PLAYER_OVERLAY_ID);
}

export const miniPlayer: FeatureDemo<"miniPlayer"> = {
	/**
	 * Open mini player when viewing comments: with the
	 * feature on, its sentinel attaches, then scrolling the comments into
	 * view (player out of view) pops the page's player into the floating
	 * mini overlay. Gate = the spec's active triple (html class + real
	 * player inside the overlay + overlay displayed) — the floating player
	 * is the beat.
	 */
	base: {
		caption: "Open mini player when viewing comments",
		id: "miniPlayerComments",
		pageType: "watch",
		run: async (page) => {
			// Narration: the mini waits for the comments scroll.
			await showCaption(page, "Mini waits until the comments are in view");
			await enableFeature(page, "miniPlayer.enabled");
			await expect(page.locator(`#${MINI_PLAYER_SENTINEL_ID}`)).toBeAttached({ timeout: 30_000 });
			await expect(page.locator("html")).not.toHaveClass(new RegExp(MINI_PLAYER_ACTIVE_CLASS));
			await page.waitForTimeout(2000);

			// Narration: the scroll is the trigger for the pop-up.
			await showCaption(page, "Scroll down and the player lifts into the mini");
			await scrollCommentsIntoView(page);
			await expectMiniPlayerActive(page);
			// The floating mini player is the payoff; hold it on camera.
			await page.waitForTimeout(3200);
			await hideCaption(page);
		},
		siteKey: "open-mini-player-when-viewing-comments"
	},
	featureId: "miniPlayer",
	settings: {
		/**
		 * Mini player position: the floating player starts at its default
		 * corner, then the position setting moves it across the screen live —
		 * the transform matrix snapping to `matrix(1, 0, 0, 1, 16, 16)` (top
		 * left) is the visible beat (the spec's own assertion).
		 */
		"miniPlayer.defaultPosition": {
			caption: "Mini player position",
			id: "miniPosition",
			pageType: "watch",
			run: async (page) => {
				// Narration: the default corner the mini opens in.
				await showCaption(page, "The mini opens at the bottom-right");
				await enableFeature(page, "miniPlayer.enabled");
				await expect(page.locator(`#${MINI_PLAYER_SENTINEL_ID}`)).toBeAttached({ timeout: 30_000 });
				await scrollCommentsIntoView(page);
				await expectMiniPlayerActive(page);

				// Non-vacuity: the mini sits at its default corner first.
				const before = await readTransform(page);
				expect(before).not.toBe("matrix(1, 0, 0, 1, 16, 16)");
				await page.waitForTimeout(2000);

				// Narration: the setting moves the mini live.
				await showCaption(page, "Now the mini moves to the top-left");
				await setOption(page, "miniPlayer.defaultPosition", "top_left");
				await expect
					.poll(() => readTransform(page), { timeout: 10_000 })
					.toBe("matrix(1, 0, 0, 1, 16, 16)");

				// The mini holds at the new corner on camera.
				await page.waitForTimeout(3000);
				await hideCaption(page);
			},
			siteKey: "default-mini-player-position"
		},
		/**
		 * Mini player size: the floating player starts at the default400x225
		 * and the size setting resizes it live — the box growing to560x315 is
		 * the visible beat (the spec's own assertion).
		 */
		"miniPlayer.defaultSize": {
			caption: "Mini player size",
			id: "miniSize",
			pageType: "watch",
			run: async (page) => {
				// Narration: the default box the mini opens in.
				await showCaption(page, "The mini opens at 400x225");
				await enableFeature(page, "miniPlayer.enabled");
				await expect(page.locator(`#${MINI_PLAYER_SENTINEL_ID}`)).toBeAttached({ timeout: 30_000 });
				await scrollCommentsIntoView(page);
				await expectMiniPlayerActive(page);

				// Non-vacuity: the default box first.
				const before = await readBox(page);
				expect(before).toEqual({ height: 225, width: 400 });
				await page.waitForTimeout(2000);

				// Narration: the setting resizes the mini live.
				await showCaption(page, "Now the mini grows to 560x315");
				// Dwell: the resize and its gate run fast, so the caption needs
				// a fixed beat of its own before it clears for the hold.
				await page.waitForTimeout(2000);
				await setOption(page, "miniPlayer.defaultSize", "560x315");
				await expect
					.poll(() => readBox(page), { timeout: 10_000 })
					.toEqual({
						height: 315,
						width: 560
					});
				// The grown mini reaches the caption zone; clear it for the hold.
				await hideCaption(page);

				// The resized mini holds on camera.
				await page.waitForTimeout(4000);
			},
			siteKey: "default-mini-player-size"
		}
	}
};
