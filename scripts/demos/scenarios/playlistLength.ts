import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { freezeAndGetTime } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

/**
 * Scrolls the playlist-length times widget to the center of its scrollport
 * and parks the real pointer on it, so the viewer watches the widget itself
 * (and its text changing) rather than the page at large.
 */
async function parkOnPlaylistTimes(page: Page): Promise<void> {
	const times = page.locator("#yte-playlist-length-ui-times");
	await times.scrollIntoViewIfNeeded();
	await times.evaluate((element) => element.scrollIntoView({ block: "center", inline: "nearest" }));
	const box = await times.boundingBox();
	if (!box) throw new Error("playlist length widget has no bounding box");
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
}

export const playlistLength: FeatureDemo<"playlistLength"> = {
	/**
	 * Display playlist length: the length UI appears in the
	 * playlist header on enable. Two gates — the widget exists and it carries
	 * real text (an empty widget would be a render of nothing).
	 */
	base: {
		caption: "Playlist length",
		id: "playlistLength",
		pageType: "playlist",
		run: async (page) => {
			await showCaption(page, "The header shows no length yet");
			await moveToViewportCenter(page);
			await page.waitForTimeout(2000);

			await enableFeature(page, "playlistLength.enabled");
			await showCaption(page, "The length widget appears in the header");

			const ui = page.locator("#yte-playlist-length-ui");
			await expect(ui).toBeVisible({ timeout: 15_000 });
			await expect
				.poll(async () => (await ui.textContent())?.trim().length ?? 0, { timeout: 10_000 })
				.toBeGreaterThan(0);

			// Trailing beat: pad past the 4 s floor (the gates resolve fast).
			await page.waitForTimeout(3600);
			await hideCaption(page);
		},
		siteKey: "display-playlist-length-information"
	},
	featureId: "playlistLength",
	settings: {
		/**
		 * Method to get playlist length: the widget totals the playlist from
		 * the Innertube API (`api`, default) or from the rendered rows (`html`).
		 * On this long playlist the API sees every item while the html pass
		 * only sums what has rendered, so flipping the setting visibly changes
		 * the total in the widget — the spec's own rebuild proof, with a
		 * number that actually moves.
		 */
		"playlistLength.lengthGetMethod": {
			caption: "Playlist length method",
			id: "methodPlaylistLength",
			pageType: "playlist",
			run: async (page) => {
				// A long playlist (the maintainer's): the API total outruns the
				// rendered-rows total, which is the whole point of the demo.
				await page.goto("https://www.youtube.com/playlist?list=PLA-lApStgDt8", {
					timeout: 60_000,
					waitUntil: "domcontentloaded"
				});
				// Shown after the goto: the navigation wipes any earlier caption.
				await showCaption(page, "The API method totals every playlist item");
				await page.waitForTimeout(3500);

				await enableFeature(page, "playlistLength.enabled");
				const times = page.locator("#yte-playlist-length-ui-times");
				await expect(times).toBeVisible({ timeout: 15_000 });
				const before = ((await times.textContent()) ?? "").trim();
				if (!before) throw new Error("the playlist widget rendered no times text");
				await parkOnPlaylistTimes(page);
				await page.waitForTimeout(1400);

				await showCaption(page, "The HTML method sums only the rendered rows");
				await setOption(page, "playlistLength.lengthGetMethod", "html");
				await expect
					.poll(async () => ((await times.textContent()) ?? "").trim(), { timeout: 10_000 })
					.not.toBe(before);

				// The widget holds with the re-derived total on camera, the
				// pointer parked on it again (its text, and width, just changed).
				await parkOnPlaylistTimes(page);
				await page.waitForTimeout(2400);
				await hideCaption(page);
			},
			siteKey: "method-to-get-playlist-length"
		},
		/**
		 * Method to get watched time: the playlist widget's watched total is
		 * computed either from YouTube's per-row progress (`youtube`, default)
		 * or from plain durations (`duration`). Pausing first keeps the number
		 * stable, then flipping the setting re-derives it on camera — the
		 * widget's text changing is the whole demo (the spec's own proof).
		 */
		"playlistLength.watchTimeGetMethod": {
			caption: "Watched time method",
			id: "methodWatchTime",
			pageType: "watch",
			requirements: ["playlistLength"],
			run: async (page) => {
				await showCaption(page, "Watched time is totalled from the rows' progress");
				// Freeze playback so the watched total cannot drift mid-demo.
				await freezeAndGetTime(page, "watch");

				await enableFeature(page, "playlistLength.enabled");
				const times = page.locator("#yte-playlist-length-ui-times");
				await expect(times).toBeVisible({ timeout: 15_000 });
				const before = ((await times.textContent()) ?? "").trim();
				if (!before) throw new Error("the playlist widget rendered no times text");
				await parkOnPlaylistTimes(page);
				await page.waitForTimeout(2000);

				await showCaption(page, "Now it adds up whole videos instead");
				await setOption(page, "playlistLength.watchTimeGetMethod", "duration");
				await expect
					.poll(async () => ((await times.textContent()) ?? "").trim(), { timeout: 10_000 })
					.not.toBe(before);

				// The widget holds with its re-derived number on camera, the
				// pointer parked on it again (its text, and width, just changed).
				await parkOnPlaylistTimes(page);
				await page.waitForTimeout(3200);
				await hideCaption(page);
			},
			siteKey: "method-to-get-watched-time"
		}
	}
};
