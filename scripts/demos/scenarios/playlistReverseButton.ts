import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

/**
 * The watch page's playlist panel order, first to last — scoped exactly
 * like the spec's `getPlaylistOrder`: the panel renderers, never the
 * recommendation rail (an unscoped list would compare unaffected links and
 * never see the reversal).
 */
async function readIds(page: Page): Promise<string[]> {
	return await page.evaluate(() => {
		const items = document.querySelectorAll<HTMLAnchorElement>(
			"ytd-playlist-panel-video-renderer a#thumbnail"
		);
		return Array.from(items).map((a) => new URL(a.href).searchParams.get("v") ?? "");
	});
}

/**
 * Reverse playlist button: lives on the WATCH page's
 * playlist panel (spec's presence test runs there, fixture `&list=`), not
 * on the bare playlist page. The gate demands an exact reversal of the
 * loaded panel — first becomes last, last becomes first — the same
 * full-array check the spec makes.
 */
export const playlistReverseButton: DemoScenario = {
	caption: "Reverse playlist button",
	featureId: "playlistReverseButton",
	id: "playlistReverseButton",
	pageType: "watch",
	run: async (page) => {
		await showCaption(page, "Reverse button appears on the panel");
		const before = await readIds(page);
		if (before.length < 3) {
			throw new Error(`playlist panel too short to show a reversal (${before.length} items)`);
		}

		await moveToViewportCenter(page);
		await page.waitForTimeout(2000);

		await enableFeature(page, "playlistReverseButton.enabled");

		const button = page.locator("#yte-playlist-reverse-button");
		await expect(button).toBeAttached({ timeout: 10_000 });
		await button.scrollIntoViewIfNeeded();
		const box = await button.boundingBox();
		if (!box) throw new Error("reverse button has no bounding box");

		// Caption off before the pointer reaches the button.
		await hideCaption(page);
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await showCaption(page, "Click it and the first video becomes the last");
		await page.waitForTimeout(900);

		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();

		await expect
			.poll(
				async () => {
					const after = await readIds(page);
					return (
						after.length === before.length &&
						after.every((id, index) => id === before[before.length - 1 - index])
					);
				},
				{ timeout: 10_000 }
			)
			.toBe(true);

		await page.waitForTimeout(1600);
		await hideCaption(page);
	},
	siteKey: "reverse-playlist-button"
};
