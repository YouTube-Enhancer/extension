import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { viewportSize } from "../viewport";

/**
 * Shorten YouTube video share link: with the feature on,
 * YouTube's own Share dialog shows the shortened `youtu.be` form instead of
 * the long watch URL. The gate reads the dialog's `#share-url` input — the
 * short form can only be the feature's doing.
 */
export const shareShortener: DemoScenario = {
	caption: "Shorten share links",
	featureId: "shareShortener",
	id: "shareShortener",
	pageType: "watch",
	run: async (page) => {
		// Config beat: the gate is what the viewer should read in the dialog.
		await showCaption(page, "The share dialog shows the youtu.be link");
		// Low centre: clear of the player's control bar and of the Share
		// button in the actions row, at whatever size this clip records.
		const { height, width } = viewportSize(page);
		await page.mouse.move(width / 2, height - 100, { steps: 8 });
		await page.waitForTimeout(800);

		await enableFeature(page, "shareShortener.enabled");
		await page.waitForTimeout(1200);

		// The actions-row Share button (same call the spec uses).
		await page.getByRole("button", { name: "Share" }).first().click();

		await expect
			.poll(() => page.locator("#share-url:visible").inputValue(), { timeout: 10_000 })
			.toContain("youtu.be");

		// Payoff beat over the dialog hold.
		await showCaption(page, "The youtu.be link instead of the long watch URL");
		// The dialog IS the demo: hold it on camera with the shortened
		// link in frame (the first cut pressed Escape right after the
		// gate, so the dialog never read on video).
		await page
			.locator("#share-url")
			.hover({ force: true })
			.catch(() => undefined);
		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	siteKey: "shorten-you-tube-video-share-link"
};
