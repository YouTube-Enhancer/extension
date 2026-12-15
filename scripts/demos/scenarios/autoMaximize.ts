import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/** The feature's own maximize marker (spec's gate). */
function maximized(page: Parameters<typeof enableFeature>[0]): Promise<boolean> {
	return page.locator("body").evaluate((body) => body.hasAttribute("yte-maximized"));
}

/**
 * Automatically maximize player: on a watch load the
 * player grows into the feature's maximized state on its own — no click,
 * the geometry just changes. Gate = the feature's `body[yte-maximized]`
 * marker (the spec's), polled inside the feature's retry budget but tight
 * enough to stay in the clip.
 */
export const autoMaximize: DemoScenario = {
	caption: "Maximize the player automatically",
	featureId: "automaticallyMaximizePlayer",
	id: "autoMaximize",
	pageType: "watch",
	run: async (page) => {
		// Pre-state: the player starts ordinary, held on camera for a beat
		// so the growth that follows reads as the feature's doing.
		await expect.poll(() => maximized(page), { timeout: 5_000 }).toBe(false);
		await showCaption(page, "Player starts out at its normal size");
		await page.waitForTimeout(2000);
		await showCaption(page, "Switch it on and the player grows to fill the screen");
		await enableFeature(page, "automaticallyMaximizePlayer.enabled");
		await expect.poll(() => maximized(page), { timeout: 13_000 }).toBe(true);
		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	siteKey: "automatically-maximize-player"
};
