import type { Page } from "@playwright/test";

import { expectBodyWithClass } from "@/src/utils/_tests/assertions";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

/** Height the base clip configures: distinct from the shipped 30, so the write has to flow through. */
const BASE_HEIGHT = 36;
/** Starting height the settings clips pin before they change it live. */
const START_HEIGHT = 30;
/** The height the height-setting clip moves to (legal range: integer 6-60). */
const TALL_HEIGHT = 48;
/** Probe-derived (seekbarHeight spec): at a 30px bar the fitted dot measures 30px. */
const FITTED_DOT_WIDTH = "30px";
/** The spec's THUMB_HIDDEN_WIDTH: hideThumb zeroes the scrubber button. */
const HIDDEN_DOT_WIDTH = "0px";

type SeekbarState = {
	/** Computed height of `.ytp-progress-bar`; null on pages without a player. */
	barHeight: null | string;
	/** The feature's height custom property on <html>; "" while the feature is off. */
	heightVar: string;
	/** Computed width of `.ytp-scrubber-button`; null wherever the bar itself is absent. */
	thumbWidth: null | string;
};

/**
 * The feature's writes (body class, height custom property) plus their effect on
 * the player, read through the seekbarHeight spec's probed selectors.
 */
async function readSeekbarState(page: Page): Promise<SeekbarState> {
	return page.evaluate(() => {
		const bar = document.querySelector(".ytp-progress-bar");
		const thumb = document.querySelector(".ytp-progress-bar .ytp-scrubber-button");
		return {
			barHeight: bar ? getComputedStyle(bar).height : null,
			heightVar: document.documentElement.style.getPropertyValue("--yte-seekbar-height"),
			thumbWidth: thumb ? getComputedStyle(thumb).width : null
		};
	});
}

/** Keeps the control bar on camera (pointer rests on the chrome itself). */
async function showControls(page: Page): Promise<void> {
	const bar = page.locator(".ytp-chrome-bottom");
	const box = await bar.boundingBox().catch(() => null);
	if (box && box.height > 0) {
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
		await page.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2, { steps: 4 });
	}
}

/**
 * Seek bar height: the native bar measures 6px, the feature raises it to the
 * configured pixel height. The pointer wakes the chrome first so the growth
 * lands on camera, and the gate reads the custom property (our write) next to
 * the rendered height (the stylesheet actually applying it).
 */
export const seekbarHeight: FeatureDemo<"seekbarHeight"> = {
	base: {
		caption: "Seek bar height",
		id: "seekbarHeight",
		pageType: "watch",
		run: async (page) => {
			await showCaption(page, "The seek bar height is set to 36 pixels");
			// Pinned before the enable: the clip must not lean on a persisted default.
			await setOption(page, "seekbarHeight.height", BASE_HEIGHT);
			await setOption(page, "seekbarHeight.hideThumb", true);
			// Dwell so the opening narration can be read.
			await page.waitForTimeout(2000);

			// Caption off before the pointer reaches the control bar.
			await hideCaption(page);
			await showControls(page);
			await showCaption(page, "The bar grows to 36 pixels on enable");
			await enableFeature(page, "seekbarHeight.enabled");

			// Sanity gate: our writes landed and the player renders exactly them.
			await expectBodyWithClass(page, "yte-seekbar-height", { timeout: 15_000 });
			await expect
				.poll(() => readSeekbarState(page), { timeout: 15_000 })
				.toMatchObject({ barHeight: `${BASE_HEIGHT}px`, heightVar: `${BASE_HEIGHT}px` });

			// Trailing beat: the narration needs its window past the gate.
			await page.waitForTimeout(2600);
			await hideCaption(page);
		},
		siteKey: "seek-bar-height"
	},
	featureId: "seekbarHeight",
	settings: {
		"seekbarHeight.height": {
			caption: "Seek bar height setting",
			id: "seekbarBarHeight",
			pageType: "watch",
			run: async (page) => {
				await showCaption(page, "The seek bar starts at a 30 pixel height");
				await setOption(page, "seekbarHeight.height", START_HEIGHT);
				await setOption(page, "seekbarHeight.hideThumb", true);
				// Dwell so the opening narration can be read.
				await page.waitForTimeout(2000);

				// Caption off before the pointer reaches the control bar.
				await hideCaption(page);
				await showControls(page);
				await enableFeature(page, "seekbarHeight.enabled");
				// Control: already on at 30px, so the move below is the setting
				// changing rather than the feature switching on.
				await expect
					.poll(() => readSeekbarState(page), { timeout: 15_000 })
					.toMatchObject({ barHeight: `${START_HEIGHT}px`, heightVar: `${START_HEIGHT}px` });

				await showCaption(page, "The height setting moves the bar to 48 pixels");
				await setOption(page, "seekbarHeight.height", TALL_HEIGHT);
				// Sanity gate: the rendered height follows the configured value exactly.
				await expect
					.poll(() => readSeekbarState(page), { timeout: 15_000 })
					.toMatchObject({ barHeight: `${TALL_HEIGHT}px`, heightVar: `${TALL_HEIGHT}px` });

				// Trailing beat: the narration needs its window past the gate.
				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "bar-height-px"
		},
		"seekbarHeight.hideThumb": {
			caption: "Hide scrubber dot",
			id: "seekbarHideThumb",
			pageType: "watch",
			run: async (page) => {
				await showCaption(page, "The seek bar is set to keep its scrubber dot");
				await setOption(page, "seekbarHeight.height", START_HEIGHT);
				await setOption(page, "seekbarHeight.hideThumb", false);
				// Dwell so the opening narration can be read.
				await page.waitForTimeout(2000);

				// Caption off before the pointer reaches the control bar.
				await hideCaption(page);
				// Seek to the midpoint first (after polling for a real
				// duration) so the scrubber dot sits center-bottom.
				await expect
					.poll(
						async () =>
							page.evaluate(() => {
								const video = document.querySelector<HTMLVideoElement>("#movie_player video");
								return video?.duration ?? 0;
							}),
						{ timeout: 15_000 }
					)
					.toBeGreaterThan(0);
				await page.evaluate(() => {
					const video = document.querySelector<HTMLVideoElement>("#movie_player video");
					if (video && video.duration > 0) video.currentTime = video.duration / 2;
				});
				// Rest on the scrubber dot itself: YouTube scales the dot in
				// on hover, so this is the only moment the dot is on camera
				// to begin with, and parking there puts its exit under the cursor.
				const scrubber = page.locator(".ytp-progress-bar .ytp-scrubber-button");
				const box = await scrubber.boundingBox();
				if (!box) throw new Error("scrubber button has no bounding box");
				const scrubberCenter = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
				await page.mouse.move(scrubberCenter.x, scrubberCenter.y, { steps: 12 });
				await page.waitForTimeout(900);
				await enableFeature(page, "seekbarHeight.enabled");

				// Control: with hideThumb off the dot fits the tall bar instead of vanishing.
				await expect
					.poll(() => readSeekbarState(page), { timeout: 15_000 })
					.toMatchObject({ barHeight: `${START_HEIGHT}px`, thumbWidth: FITTED_DOT_WIDTH });

				await showCaption(page, "The dot leaves the bar when hide thumb turns on");
				await setOption(page, "seekbarHeight.hideThumb", true);

				// Sanity gate: the hide class landed and the dot measures zero.
				await expectBodyWithClass(page, "yte-seekbar-height-hide-thumb", { timeout: 15_000 });
				await expect
					.poll(() => readSeekbarState(page), { timeout: 15_000 })
					.toMatchObject({ thumbWidth: HIDDEN_DOT_WIDTH });

				// Hold the pointer where the dot was, so its absence reads
				// under the cursor through the trailing beat.
				await page.mouse.move(scrubberCenter.x, scrubberCenter.y, { steps: 4 });
				// Trailing beat: the narration needs its window past the gate.
				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "hide-the-scrubber-dot"
		}
	}
};
