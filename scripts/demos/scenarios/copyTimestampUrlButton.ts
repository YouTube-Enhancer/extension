import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Copy video URL with timestamp: real pointer click (the
 * story is "the user clicks this"), then two gates — the feature's own
 * copied tooltip (visible proof) and the clipboard actually carrying a
 * timestamped URL (hard proof; chromium has clipboard-read permission).
 * Tooltip asserted first: it only lives ~1.2 s.
 */
export const copyTimestampUrlButton: DemoScenario = {
	caption: "Copy video URL with timestamp",
	featureId: "copyTimestampUrlButton",
	id: "copyTimestampUrlButton",
	pageType: "watch",
	run: async (page) => {
		await showCaption(page, "Copy button shows up in the player controls");
		await setOption(page, "copyTimestampUrlButton.button.placement", placementRecord.left);
		await enableFeature(page, "copyTimestampUrlButton.button.enabled");

		await ensurePlayerControlsVisible(page, "watch");
		await expectFeatureButtonToBeTruthy(page, "yte-feature-copyTimestampUrlButton-button");
		const button = page.locator("#yte-feature-copyTimestampUrlButton-button");
		const box = await button.boundingBox();
		if (!box) throw new Error("copy-timestamp button has no bounding box");
		// The setup steps above resolve fast, so the caption needs its
		// own dwell before the pointer travels.
		await page.waitForTimeout(2000);
		// Hide before the pointer travels to the button on the control bar.
		await hideCaption(page);

		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await page.waitForTimeout(900);

		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();
		await showCaption(page, "Clicking copies a URL stamped with the current time");

		await expect(page.locator("#yte-feature-copyTimestampUrlButton-tooltip")).toBeVisible({
			timeout: 5_000
		});
		await expect
			.poll(() => page.evaluate(() => navigator.clipboard.readText()), { timeout: 5_000 })
			.toMatch(/[?&]t=\d+/);

		// Let the first tooltip fade, then click again so the closing frames
		// catch the tooltip alive instead of trailing on an empty bar.
		await page.waitForTimeout(1600);
		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();
		await page.waitForTimeout(900);
		await hideCaption(page);
	},
	siteKey: "copy-video-url-with-timestamp-button"
};
