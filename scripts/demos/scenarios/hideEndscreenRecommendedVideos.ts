import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { ensureAutoplayOff, reachEndedMode } from "./endscreenHelpers";

/**
 * Hide recommended videos on the end screen: the fullscreen grid of
 * suggested videos is up at ended-mode, then the feature removes it.
 */
export const hideEndscreenRecommendedVideos: DemoScenario = {
	caption: "Hide recommended videos on the end screen",
	featureId: "hideEndscreenRecommendedVideos",
	id: "hideEndscreenRecommendedVideos",
	pageType: "watch",
	run: async (page) => {
		const { hideEndscreenRecommendedVideos: feature } = hideFeatureSelectors;
		const { bodyClass, selectors } = feature;
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });
		await ensureAutoplayOff(page);

		await reachEndedMode(page);
		// Caption once the staging clicks are done.
		await showCaption(page, "Recommended videos fill the end screen");
		// Non-vacuity: the recommended-videos grid must be visible first.
		const grid = page.locator("div.ytp-fullscreen-grid").first();
		await expect(grid).toBeVisible({ timeout: 15_000 });
		await page.waitForTimeout(2200);

		// Caption the removal while the gates prove the grid is gone.
		await showCaption(page, "End screen grid disappears");
		await enableFeature(page, "hideEndscreenRecommendedVideos.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, selectors, { requireMatch: true });

		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "hide-recommended-videos-on-endscreen"
};
