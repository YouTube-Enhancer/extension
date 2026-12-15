import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * These three are transitions, not states (maintainer direction): a
 * screenshot only shows the AFTER, and nobody remembers what the font,
 * the corners, or the time display looked like before — each demo now
 * shows both states in one clip (before → enable → after).
 */

/** Computed border-radius of a home thumbnail (rounded before,0 after). */
function thumbRadius(page: Page): Promise<null | string> {
	return page.evaluate(() => {
		const thumb = document.querySelector<HTMLElement>(
			"ytd-rich-item-renderer #thumbnail, a#thumbnail"
		);
		return thumb ? getComputedStyle(thumb).borderRadius : null;
	});
}

/**
 * Sharp corners: thumbnails are rounded on camera, then snap square —
 * gate = the spec's body class plus the computed radius actually going
 * to0 (the non-vacuity before-gate proves something was rounded).
 */
export const sharpCorners: DemoScenario = {
	caption: "Sharp corners",
	featureId: "sharpCorners",
	id: "sharpCorners",
	pageType: "home",
	run: async (page) => {
		// Narrates the before state and the snap while both gates run.
		await showCaption(page, "Watch the rounded corners snap to square");
		await expect
			.poll(() => page.evaluate(() => document.body.classList.contains("yte-sharp-corners")), {
				timeout: 5_000
			})
			.toBe(false);
		// The feed renders its thumbnails a beat after staging; wait for a rounded one.
		await expect.poll(() => thumbRadius(page), { timeout: 15_000 }).not.toBeNull();
		const before = await thumbRadius(page);
		if (!before || before === "0px") throw new Error("no rounded thumbnail to flatten");
		await page.waitForTimeout(2000);

		await enableFeature(page, "sharpCorners.enabled");
		await expect
			.poll(() => page.evaluate(() => document.body.classList.contains("yte-sharp-corners")), {
				timeout: 15_000
			})
			.toBe(true);
		await expect.poll(() => thumbRadius(page), { timeout: 10_000 }).toBe("0px");
		await showCaption(page, "Square now, with the radius reading 0px");
		await page.waitForTimeout(2900);
		await hideCaption(page);
	},
	siteKey: "sharp-corners"
};
