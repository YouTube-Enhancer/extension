import type { Page } from "@playwright/test";

import { expectBodyWithClass } from "@/src/utils/_tests/assertions";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

/** The setting's ceiling (`videosPerRow` metadata: min 1, max 16). */
const MAX_COLUMNS = 16;

/**
 * The rendered column count - the spec's own algorithm: widest row wins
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
 * Videos per row, staged on channel_videos - the page the spec proves the
 * feature on. The clip shows the feature ADDING columns: it first measures
 * what YouTube lays out by itself at this recording size, then stages two
 * more and proves the grid actually widened. Two earlier misses, both
 * diagnosed from the spec: (a) home is NOT in the spec's explicit
 * `testPages = [channel_videos, watch]`, and (b) the count only reaches the
 * page through the `--yte-videos-per-row-count` custom property, so the gate
 * leads with the spec's own var check plus the body class, with the rendered
 * width measurement as the visual proof.
 */
export const videosPerRow: DemoScenario = {
	caption: "Videos per row",
	featureId: "videosPerRow",
	id: "videosPerRow",
	pageType: "channel_videos",
	run: async (page) => {
		// Baseline first: the grid YouTube renders unaided at this size is
		// what the staged count has to beat (the feature's point is MORE).
		await expect.poll(() => getRenderedColumnCount(page), { timeout: 15_000 }).toBeGreaterThan(0);
		const defaultColumns = await getRenderedColumnCount(page);
		const stagedColumns = Math.min(MAX_COLUMNS, defaultColumns + 2);
		if (stagedColumns <= defaultColumns) {
			throw new Error(
				`the default grid already sits at ${defaultColumns} columns (the ${MAX_COLUMNS} ceiling)`
			);
		}

		// Config beat: the baseline this clip stages above.
		await showCaption(page, `YouTube lays out ${defaultColumns} videos per row by default`);
		await moveToViewportCenter(page);
		await page.waitForTimeout(2000);

		await setOption(page, "videosPerRow.videosPerRow", stagedColumns);
		await enableFeature(page, "videosPerRow.enabled");

		// Primary gate: the spec's own - body class + custom property.
		await expectBodyWithClass(page, "yte-videos-per-row", { timeout: 15_000 });
		await expect
			.poll(
				() =>
					page.evaluate(() =>
						document.documentElement.style.getPropertyValue("--yte-videos-per-row-count")
					),
				{ timeout: 10_000 }
			)
			.toBe(String(stagedColumns));

		// Visual proof: the grid actually widened to the staged count, and
		// that count is more than the default it was measured against.
		await expect.poll(() => getRenderedColumnCount(page), { timeout: 15_000 }).toBe(stagedColumns);
		expect(
			await getRenderedColumnCount(page),
			"the staged grid must show MORE columns than the default"
		).toBeGreaterThan(defaultColumns);

		await showCaption(page, `The grid goes from ${defaultColumns} across to ${stagedColumns}`);
		await page.waitForTimeout(3800);
		await hideCaption(page);
	},
	siteKey: "videos-per-row"
};
