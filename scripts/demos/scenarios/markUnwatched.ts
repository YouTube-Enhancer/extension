import type { Page } from "@playwright/test";

import type { YouTubePlayerDiv } from "@/src/types";

import {
	PLAYLIST_ITEM_SELECTOR,
	RESET_BUTTON_CLASS
} from "@/src/features/playlistManagementButtons/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPage, waitForExtensionReady } from "@/src/utils/_tests/navigation";
import { pageSetup } from "@/src/utils/_tests/pageSetup";
import { watchToTheEnd } from "@/src/utils/_tests/watchLater";
import { THUMBNAIL_PROGRESS_BAR_SELECTORS } from "@/src/utils/video";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

const RESET = `.${RESET_BUTTON_CLASS}`;
const PROGRESS = [...THUMBNAIL_PROGRESS_BAR_SELECTORS];
const WATCH_LATER_URL = "https://www.youtube.com/playlist?list=WL";
/**
 * Rows staging may try, in list order: the top row first, then the next ones
 * while a candidate refuses to stage (removed, private, a Short that never
 * lands on a watch page, a pre-roll that outlasts its budget). The cap keeps a
 * pathological list from turning setup into an unbounded hunt, and bounds how
 * far from the top the demo can end up.
 */
const STAGE_CANDIDATES = 5;
/** The top row gets the long budget: this account serves a pre-roll on most loads. */
const TOP_ROW_TIMEOUT_MS = 180_000;
/** Fallback rows get half as much: the row above already failed for a reason. */
const FALLBACK_TIMEOUT_MS = 90_000;

/**
 * The row `setup` staged: its position in the live list and its video id,
 * read at record time: Watch Later's top row is whatever the account holds,
 * so no id is hard-coded. One recording process runs `setup` to completion
 * before it runs `run` on the same scenario object, so the module variable is
 * the hand-off between them.
 */
let stagedRow: null | { id: string; index: number } = null;

/** Where the video's row sits in the live list right now; -1 when it is not listed. */
async function indexOfRow(page: Page, id: string): Promise<number> {
	return page.evaluate(
		({ itemSel, target }) => {
			const items = Array.from(document.querySelectorAll(itemSel));
			return items.findIndex((item) => {
				const anchor = item.querySelector<HTMLAnchorElement>('a[href*="watch?v="]');
				return !!anchor && new URL(anchor.href, location.origin).searchParams.get("v") === target;
			});
		},
		{ itemSel: PLAYLIST_ITEM_SELECTOR, target: id }
	);
}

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
 * Stages one candidate: its watch page, watched to the end so the row carries
 * the progress the reset button only renders on. Membership needs no work:
 * the id came out of the live Watch Later list, so nothing is ever written to
 * the playlist (nothing can be removed from it either), and the history entry
 * the reset handler deletes is exactly what this creates.
 */
async function stageCandidate(page: Page, id: string, timeout: number): Promise<void> {
	await navigateToPage(page, `https://www.youtube.com/watch?v=${id}`);
	await waitForExtensionReady(page);
	await watchToTheEnd(page, id, { timeout });
}

/** The live list's row ids in DOM order (a row with no watch link is skipped). */
async function topRowIds(page: Page): Promise<string[]> {
	// First render of the rows has crossed 15 s under load elsewhere, so 30.
	await expect(page.locator(PLAYLIST_ITEM_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
	return page.evaluate(
		(itemSel) =>
			Array.from(document.querySelectorAll(itemSel))
				.map((item) => {
					const anchor = item.querySelector<HTMLAnchorElement>('a[href*="watch?v="]');
					return anchor ? new URL(anchor.href, location.origin).searchParams.get("v") : null;
				})
				.filter((id): id is string => id !== null),
		PLAYLIST_ITEM_SELECTOR
	);
}

/**
 * Mark as unwatched: on the account's Watch Later (fixture `playlistChipBar` —
 * a writable playlist), the TOP row's reset button is pressed with a real
 * pointer, the red progress bar drops to zero on camera, then the video is
 * watched to the end again and the demo ends on the history page with the row
 * restored — the history entry is exactly what mark-as-unwatched deletes, and
 * it returns in seconds (the Watch Later bar only follows after YouTube's
 * propagation, measured in minutes by the E2E spec, so it cannot be the
 * in-clip proof).
 * The reset button only exists on watched rows (the feature's own rule), so a
 * staged row missing its bar fails by name. The target row is chosen at
 * record time from the live list (see `setup`), never hard-coded.
 */
export const markUnwatched: DemoScenario = {
	caption: "Mark as unwatched",
	featureId: "playlistManagementButtons",
	id: "markUnwatched",
	pageType: "playlist",
	requirements: ["playlistChipBar"],
	requiresAuth: true,
	run: async (page) => {
		if (!stagedRow) {
			throw new Error("markUnwatched: setup staged no row (run() executed before setup())");
		}
		const { id: target, index: stagedIndex } = stagedRow;

		// Top of the list is this demo's premise: the staged row is in the first
		// batch Watch Later renders, so there is no scroll to do (the old target
		// sat at index 107 of 111 and needed a scroll-to-bottom poll). A list
		// that reordered under the staged row fails by name instead of quietly
		// recording a deep row.
		await expect
			.poll(() => indexOfRow(page, target), { intervals: [500], timeout: 15_000 })
			.not.toBe(-1);
		const liveIndex = await indexOfRow(page, target);
		if (liveIndex >= STAGE_CANDIDATES) {
			throw new Error(
				`markUnwatched: staged row ${stagedIndex + 1} (${target}) is now at position ${liveIndex + 1}: not the top of the list`
			);
		}
		console.log(`[markUnwatched] asserting row ${liveIndex + 1} of the list (${target})`);

		// Establish the scene: the watched row with its progress bar, idle.
		// Narration names the real position - a fallback row (row 1 refused to
		// stage) must not be narrated as the top row.
		await showCaption(
			page,
			liveIndex === 0
				? "In Watch Later, the top row shows red progress"
				: `In Watch Later, row ${liveIndex + 1} shows red progress`
		);
		await page.waitForTimeout(2000);
		await enableFeature(page, "playlistManagementButtons.resetButton.enabled");

		// The staged row: in Watch Later with progress (the feature only
		// renders its reset button on rows that still have watch progress).
		const row = page
			.locator(PLAYLIST_ITEM_SELECTOR)
			.filter({ has: page.locator(`a[href*="v=${target}"]`) })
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
		await expect.poll(() => progressOf(page, target), { timeout: 10_000 }).toBe(0);
		// Let the emptied row linger so the drop reads on camera.
		await page.waitForTimeout(1300);

		// Round trip: watch it to the end again (seek keeps it inside the
		// clip regardless of rate caps) so YouTube records it as watched.
		await navigateToPage(page, `https://www.youtube.com/watch?v=${target}`);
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
					}, target),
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
		await expect(page.locator(`a[href*="v=${target}"]`).first()).toBeAttached({ timeout: 12_000 });

		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	setup: async (page) => {
		// Pick the target from the live list: the top row first, the next few
		// as bounded fallbacks. Unrecorded staging (the history entry the reset
		// handler's remove call can find) cannot ride along in `run`: the
		// encoded clip is capped at 30 s and watchToTheEnd gets minutes here to
		// out-wait pre-roll ads.
		await navigateToPage(page, WATCH_LATER_URL);
		await waitForExtensionReady(page);
		const candidates = (await topRowIds(page)).slice(0, STAGE_CANDIDATES);
		if (candidates.length === 0) {
			throw new Error("markUnwatched setup: the Watch Later list rendered no rows");
		}
		const failures: string[] = [];
		for (const [index, id] of candidates.entries()) {
			const timeout = index === 0 ? TOP_ROW_TIMEOUT_MS : FALLBACK_TIMEOUT_MS;
			try {
				await stageCandidate(page, id, timeout);
				stagedRow = { id, index };
				console.log(`[markUnwatched] staged row ${index + 1} of the list (${id})`);
				return;
			} catch (error) {
				failures.push(
					`row ${index + 1} (${id}): ${error instanceof Error ? error.message : String(error)}`
				);
			}
		}
		throw new Error(
			`markUnwatched setup: none of the first ${STAGE_CANDIDATES} Watch Later rows staged: ${failures.join("; ")}`
		);
	},
	siteKey: "mark-as-unwatched-button"
};
