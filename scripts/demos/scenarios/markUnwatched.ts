import type { Page } from "@playwright/test";

import type { YouTubePlayerDiv } from "@/src/types";

import {
	PLAYLIST_ITEM_SELECTOR,
	RESET_BUTTON_CLASS
} from "@/src/features/playlistManagementButtons/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPage, waitForExtensionReady } from "@/src/utils/_tests/navigation";
import { pageSetup } from "@/src/utils/_tests/pageSetup";
import { ensureInWatchLater, watchToTheEnd } from "@/src/utils/_tests/watchLater";
import { THUMBNAIL_PROGRESS_BAR_SELECTORS } from "@/src/utils/video";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

const RESET = `.${RESET_BUTTON_CLASS}`;
const PROGRESS = [...THUMBNAIL_PROGRESS_BAR_SELECTORS];
/**
 * The Watch Later short the E2E suite stages for this flow (the same
 * ensure + watch-to-end pairing playlistManagementButtons.spec uses).
 * Setup re-watches it on every run because youtubei.js's history removal
 * searches freshly fetched history pages — an entry that fell off them
 * fails with "Video not found in watch history".
 */
const TARGET = "WldIfjaOAAE";

/** Progress presence for one video's row: 1 = bar above zero, 0 = none, -1 = row missing. */
async function progressOf(page: Page, id: string): Promise<number> {
	return page.evaluate(
		({ itemSel, selectors, target }) => {
			const items = Array.from(document.querySelectorAll(itemSel));
			const item = items.find((element) => {
				const anchor = element.querySelector<HTMLAnchorElement>('a[href*="watch?v="]');
				return !!anchor && new URL(anchor.href, location.origin).searchParams.get("v") === target;
			});
			if (!item) return -1;
			for (const selector of selectors) {
				const bar = item.querySelector<HTMLElement>(selector);
				if (bar && (parseFloat(bar.style.width) || 0) > 0) return 1;
			}
			return 0;
		},
		{ itemSel: PLAYLIST_ITEM_SELECTOR, selectors: PROGRESS, target: id }
	);
}

/**
 * Mark as unwatched: on the account's
 * Watch Later (fixture `playlistChipBar` — a writable playlist), the staged
 * row's reset button is pressed with a real pointer, the red progress bar
 * drops to zero on camera, then the video is watched to the end again and
 * the demo ends on the history page with the row restored — the history
 * entry is exactly what mark-as-unwatched deletes, and it returns in
 * seconds (the Watch Later bar only follows after YouTube's propagation,
 * measured in minutes by the E2E spec, so it cannot be the in-clip proof).
 * The reset button only exists on watched rows (the feature's own rule),
 * so the staged row missing its bar fails by name.
 */
export const markUnwatched: DemoScenario = {
	caption: "Mark as unwatched",
	featureId: "playlistManagementButtons",
	id: "markUnwatched",
	pageType: "playlist",
	requirements: ["playlistChipBar"],
	requiresAuth: true,
	run: async (page) => {
		// Establish the scene: the watched row with its progress bar, idle.
		// Narration: the row the reset button will act on.
		await showCaption(page, "In Watch Later, the row shows red progress");
		await page.waitForTimeout(2000);
		await enableFeature(page, "playlistManagementButtons.resetButton.enabled");

		// Watch Later builds its list in batches: only the first ~100 of its rows
		// are in the DOM up front, and the staged row sits near the end of the
		// list (measured at index 107 of 111), so the list is scrolled to the end
		// until the batch that holds it renders — the locator below waits for a
		// button on a row that was never built, and toBeAttached cannot scroll
		// for an element that does not exist yet. The scroll has to live in `run`:
		// the navigation before it resets any scroll the setup could have made.
		await expect
			.poll(
				async () =>
					page.evaluate(
						({ itemSel, target }) => {
							window.scrollTo(0, document.documentElement.scrollHeight);
							return Array.from(document.querySelectorAll(itemSel)).filter(
								(item) => !!item.querySelector(`a[href*="v=${target}"]`)
							).length;
						},
						{ itemSel: PLAYLIST_ITEM_SELECTOR, target: TARGET }
					),
				{ intervals: [500], timeout: 15_000 }
			)
			.toBeGreaterThan(0);

		// The staged row: in Watch Later with progress (the feature only
		// renders its reset button on rows that still have watch progress).
		const row = page
			.locator(PLAYLIST_ITEM_SELECTOR)
			.filter({ has: page.locator(`a[href*="v=${TARGET}"]`) })
			.first();
		const reset = row.locator(RESET);
		await expect(reset).toBeAttached({ timeout: 15_000 });

		// Hover the row so the camera sees the buttons render, then click
		// exactly as the spec does — locator.click() carries hit-target
		// checks my manual coordinates lacked (that miss is why the first
		// attempt's progress never moved).
		await row.scrollIntoViewIfNeeded();
		const rowBox = await row.boundingBox();
		if (!rowBox) throw new Error("staged row has no bounding box");
		// Narration: the press and the bar dropping ride through the gates.
		await showCaption(page, "Resetting clears the watch progress on this row");
		await page.mouse.move(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2, { steps: 8 });
		await page.waitForTimeout(700);
		await reset.click();

		// Gate 1 (the spec's): the button leaves — it only exists on rows
		// with watch progress, and the click just dropped that progress.
		await expect(reset).not.toBeAttached({ timeout: 10_000 });

		// Gate 2 (visible proof): the red progress bar is gone. The feature
		// removes the overlay locally once the history edit lands, so this
		// reads zero without waiting on YouTube's server-side propagation
		// (the spec allows 90 s + reloads for the account state itself).
		await expect.poll(() => progressOf(page, TARGET), { timeout: 10_000 }).toBe(0);
		// Let the emptied row linger so the drop reads on camera.
		await page.waitForTimeout(1300);

		// Round trip: watch it to the end again (seek keeps it inside the
		// clip regardless of rate caps) so YouTube records it as watched.
		await navigateToPage(page, `https://www.youtube.com/watch?v=${TARGET}`);
		await waitForExtensionReady(page);
		// The post-navigation setup every navigateToPageType leg gets: it drains a
		// pre-roll (seek the ad to its end, click skip) instead of letting it play
		// out. Without the drain the ready-gate below can only wait, and a full ad
		// (measured: three straight runs on this account) either blows its 8 s
		// budget or the clip's 30 s encode budget.
		await pageSetup(page);
		// Narration after the navigation (it wipes the page-side caption).
		await showCaption(page, "Watch it again and YouTube logs it as watched");
		// Pre-rolls share the player: seek only once the page's own video is
		// loaded and no ad is showing (the spec's retry absorbed one of
		// these; in-clip there is no retry, so it fails by name instead).
		await expect
			.poll(
				async () =>
					page.evaluate(async (target) => {
						const player = document.querySelector<YouTubePlayerDiv>("div#movie_player");
						const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
						if (!player || !video) return "no player";
						const data = await player.getVideoData();
						if (data.video_id !== target) return "not the video yet";
						if (player.classList.contains("ad-showing")) return "ad";
						return "ready";
					}, TARGET),
				{ intervals: [500], timeout: 8_000 }
			)
			.toBe("ready");
		await page.keyboard.press("ShiftLeft");
		await page.evaluate(async () => {
			const video = document.querySelector<HTMLVideoElement>("video");
			if (!video) return;
			video.muted = false;
			video.playbackRate = 4;
			if (video.duration > 0) video.currentTime = Math.max(0, video.duration - 4);
			try {
				await video.play();
			} catch {}
		});
		await page.waitForTimeout(2000);

		// The account's watch history is what the reset deleted, and it is
		// what comes back: end on the history page with the row restored.
		// (The Watch Later bar itself only follows after YouTube's
		// propagation — measured in minutes by the E2E spec — so it cannot
		// be the in-clip proof.)
		await navigateToPage(page, "https://www.youtube.com/feed/history");
		await waitForExtensionReady(page);
		// Narration after the navigation: the deleted entry is what returns.
		await showCaption(page, "The history entry is back, so the row reads watched");
		await expect(page.locator(`a[href*="v=${TARGET}"]`).first()).toBeAttached({ timeout: 12_000 });

		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	setup: async (page) => {
		// Unrecorded staging: Watch Later membership plus a history entry
		// the reset handler's remove call can find. This cannot ride along
		// in `run` — the encoded clip is capped at 15 s and watchToTheEnd
		// gets a generous three-minute budget here to out-wait pre-roll ads.
		await ensureInWatchLater(page, TARGET);
		await watchToTheEnd(page, TARGET, { timeout: 180_000 });
	},
	siteKey: "mark-as-unwatched-button"
};
