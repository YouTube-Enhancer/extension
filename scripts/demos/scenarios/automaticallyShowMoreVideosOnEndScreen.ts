import { expectBodyWithClass, expectBodyWithoutClass } from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { ensureAutoplayOff, reachEndedMode } from "./endscreenHelpers";

/**
 * Show more videos on the end screen: the default end-of-video state
 * (YouTube's big fullscreen grid) swaps for the HTML5 end screen the
 * feature unlocks — the body classes plus the spec's own
 * `display: block` assertion on `div.html5-endscreen`.
 */
export const automaticallyShowMoreVideosOnEndScreen: DemoScenario = {
	caption: "Show more videos on the end screen",
	featureId: "automaticallyShowMoreVideosOnEndScreen",
	id: "endScreenShowMore",
	pageType: "watch",
	run: async (page) => {
		await ensureAutoplayOff(page);
		await expectBodyWithoutClass(page, "yte-show-html5-endscreen", { timeout: 10_000 });

		await showCaption(page, "YouTube's own fullscreen grid takes over at the end");
		await reachEndedMode(page);
		// Non-vacuity: the default fullscreen grid must be on camera first.
		const grid = page.locator("div.ytp-fullscreen-grid").first();
		await expect(grid).toBeVisible({ timeout: 15_000 });
		await page.waitForTimeout(2000);

		await showCaption(page, "Enable it and more videos fill the grid");
		await enableFeature(page, "automaticallyShowMoreVideosOnEndScreen.enabled");
		await expectBodyWithClass(page, "yte-show-html5-endscreen", { timeout: 15_000 });
		await expectBodyWithClass(page, "yte-hide-ytp-fullscreen-grid", { timeout: 15_000 });
		// The whole user-visible payload: the HTML5 end screen renders.
		const endScreen = page.locator("#movie_player.ended-mode div.html5-endscreen");
		await expect(endScreen).toHaveCSS("display", "block");

		await page.waitForTimeout(2200);
		await hideCaption(page);
	},
	// Autoplay-off is persistent session state: staging it here keeps the
	// (occasionally slow) settings-menu dance outside the trim, exactly
	// like the ambient demo's setup. The in-run call below is then an
	// instant guard.
	setup: async (page) => {
		await navigateToPageType(page, "watch");
		await ensureAutoplayOff(page);
	},
	siteKey: "automatically-show-more-videos-on-end-screen"
};
