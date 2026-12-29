import type { Page } from "@playwright/test";

import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Clicks the first id-bearing Shorts anchor on home and returns its id.
 *
 * The click is a locator click on the anchor itself, not raw coordinates
 * and not a scripted element click: that is the proven path from the
 * feature spec, where a genuine click on the anchor is what the feature's
 * window-capture claim layer sees and converts into the watch load that
 * actually plays. Coordinates could land on thumbnail chrome instead of
 * the anchor, and a dispatched navigation (the spec's rejected paths)
 * intermittently errored or replayed the previous Short.
 *
 * The feed also carries a bare `/shorts/` shelf root with no video id, so
 * the href regex requires one. `excludeId` skips the control beat's Short
 * when a second one exists; if excluding it leaves nothing, the same
 * first anchor is clicked anyway and its id is used as the expected one.
 */
async function clickShortsAnchor(page: Page, excludeId?: string): Promise<string> {
	const findHref = async (exclude: string): Promise<null | string> =>
		page.evaluate((excluded) => {
			const anchors = Array.from(
				document.querySelectorAll<HTMLAnchorElement>('a[href^="/shorts/"]')
			);
			const anchor = anchors.find((a) => {
				const match = a.getAttribute("href")?.match(/^\/shorts\/([^/?#]+)\/?$/);
				return match && match[1] !== excluded;
			});
			return anchor?.getAttribute("href") ?? null;
		}, exclude);
	let href = await findHref(excludeId ?? "");
	if (!href && excludeId) href = await findHref("");
	if (!href) throw new Error("home should expose an id-bearing Shorts anchor");
	const id = href.match(/\/shorts\/([^/?#]+)/)?.[1];
	if (!id) throw new Error(`Shorts anchor href carries no id: ${href}`);
	const anchor = page.locator(`a[href="${href}"]`).first();
	await anchor.scrollIntoViewIfNeeded();
	await anchor.click();
	return id;
}

/** Whether home again exposes an id-bearing Shorts anchor (same href shape as the spec). */
async function hasHomeShortsAnchor(page: Page): Promise<boolean> {
	return page.evaluate(() =>
		Array.from(document.querySelectorAll('a[href^="/shorts/"]')).some((a) =>
			/^\/shorts\/[^/?#]+\/?$/.test(a.getAttribute("href") ?? "")
		)
	);
}

/** The watch player's paused flag (null until `#movie_player video` exists). */
async function readPlayerPaused(page: Page): Promise<boolean | null> {
	return page.evaluate(
		() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
	);
}

/** The loaded video id via `#movie_player.getVideoData()` (the spec's cast). */
async function readPlayerVideoId(page: Page): Promise<null | string> {
	return page.evaluate(() => {
		const player = document.querySelector("#movie_player") as unknown as null | {
			getVideoData?: () => { video_id?: string };
		};
		try {
			return player?.getVideoData?.().video_id ?? null;
		} catch {
			return null;
		}
	});
}

/**
 * Open Shorts in the regular player: with the feature off a home Shorts
 * click lands on the Shorts player (control beat, then back home), and
 * with it on the same click lands on `/watch?v=<id>` playing that exact
 * video (probed in the feature spec: URL, `getVideoData().video_id`, not
 * paused, and no `.ytp-error-content`).
 */
export const convertShortsToRegularVideo: DemoScenario = {
	caption: "Open Shorts in the regular player",
	featureId: "convertShortsToRegularVideo",
	id: "convertShortsToRegularVideo",
	pageType: "home",
	run: async (page) => {
		// Pinned off: a Shorts click takes the native Shorts player.
		await disableFeature(page, "convertShortsToRegularVideo.enabled");
		await showCaption(page, "With it off, a Short opens the Shorts player");
		// Dwell so the opening narration can be read before the click.
		await page.waitForTimeout(2000);
		const controlId = await clickShortsAnchor(page);
		await expect(page.locator("#shorts-player video")).toBeAttached({ timeout: 30_000 });
		// Let the Short actually play on camera before going back; going back the moment the
		// element attaches reads as a black flash (first recording, Dec 2026).
		await expect
			.poll(
				() =>
					page.evaluate(() => {
						const video = document.querySelector<HTMLVideoElement>("#shorts-player video");
						return video ? video.readyState >= 2 && !video.paused : false;
					}),
				{ timeout: 15_000 }
			)
			.toBe(true);
		await page.waitForTimeout(1800);
		await page.goBack();
		await expect.poll(async () => hasHomeShortsAnchor(page), { timeout: 30_000 }).toBe(true);
		await page.waitForTimeout(600);

		await showCaption(page, "Switch it on and it opens in the regular player");
		await enableFeature(page, "convertShortsToRegularVideo.enabled");
		// A different Short than the control beat's when the feed offers one.
		const convertedId = await clickShortsAnchor(page, controlId);
		// Gates: the watch URL for the clicked id, the player loaded with
		// that same video and playing it, and no playback error on screen.
		await expect
			.poll(
				() => {
					try {
						const url = new URL(page.url());
						return url.pathname === "/watch" && url.searchParams.get("v") === convertedId;
					} catch {
						return false;
					}
				},
				{ timeout: 30_000 }
			)
			.toBe(true);
		await expect.poll(async () => readPlayerVideoId(page), { timeout: 30_000 }).toBe(convertedId);
		await expect.poll(async () => readPlayerPaused(page), { timeout: 30_000 }).toBe(false);
		await expect(page.locator(".ytp-error-content")).toHaveCount(0);

		// Trailing beat: the converted player keeps playing under the narration.
		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	siteKey: "convert-shorts-to-regular-videos"
};
