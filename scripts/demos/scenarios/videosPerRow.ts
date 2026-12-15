import type { Page } from "@playwright/test";

import { expectBodyWithClass } from "@/src/utils/_tests/assertions";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * The rendered column count — the spec's own algorithm: widest row wins
 * (a hero/ad row or a flex-shifted tile must not skew the count), scoped
 * to the rich grid, zero-size rects dropped.
 */
async function getRenderedColumnCount(page: Page): Promise<number> {
	return await page.evaluate(() => {
		const tops = Array.from(
			document.querySelectorAll<HTMLElement>("ytd-rich-grid-renderer ytd-rich-item-renderer")
		)
			.map((tile) => tile.getBoundingClientRect())
			.filter((rect) => rect.width > 0 && rect.height > 0)
			.map(({ top }) => top)
			.sort((a, b) => a - b);
		let widest = 0;
		let rowTop = -Infinity;
		let inRow = 0;
		for (const top of tops) {
			if (Math.abs(top - rowTop) > 4) {
				rowTop = top;
				inRow = 1;
			} else {
				inRow++;
			}
			widest = Math.max(widest, inRow);
		}
		return widest;
	});
}

/**
 * Videos per row: staged on channel_videos with value 2 —
 * the exact recipe the spec proves end to end. Two earlier misses, both
 * diagnosed from the spec: (a) home is NOT in the spec's explicit
 * `testPages = [channel_videos, watch]`, and the layout caps around 4 there;
 * (b) the count only reaches the page through the
 * `--yte-videos-per-row-count` custom property, so the gate leads with the
 * spec's own var check plus the body class, with the rendered-width
 * measurement (widest row, value 2 → grid visibly halves) as the visual
 * proof.
 */
export const videosPerRow: DemoScenario = {
	caption: "Videos per row",
	featureId: "videosPerRow",
	id: "videosPerRow",
	pageType: "channel_videos",
	run: async (page) => {
		// Config beat: the value this clip stages before the grid reacts.
		await showCaption(page, "The grid is set to 2 videos per row");
		await page.mouse.move(640, 360, { steps: 8 });
		await page.waitForTimeout(2000);

		await setOption(page, "videosPerRow.videosPerRow", 2);
		await enableFeature(page, "videosPerRow.enabled");

		// Primary gate: the spec's own — body class + custom property.
		await expectBodyWithClass(page, "yte-videos-per-row", { timeout: 15_000 });
		await expect
			.poll(
				() =>
					page.evaluate(() =>
						document.documentElement.style.getPropertyValue("--yte-videos-per-row-count")
					),
				{ timeout: 10_000 }
			)
			.toBe("2");

		// Visual proof: the grid actually halved (default layout measured 4).
		await expect.poll(() => getRenderedColumnCount(page), { timeout: 15_000 }).toBe(2);

		await showCaption(page, "The rows halve, from 4 across down to 2");
		await page.waitForTimeout(3800);
		await hideCaption(page);
	},
	siteKey: "videos-per-row"
};
