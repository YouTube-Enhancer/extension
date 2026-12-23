import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

const {
	hideSidebarRecommendedVideos: { bodyClass, selectors }
} = hideFeatureSelectors;

/**
 * Hide recommended videos: the watch page's sidebar
 * recommendations are scrolled into frame, proven visible, then hidden —
 * same two-sided pattern as the other hide demos.
 */
export const hideSidebarRecommendedVideos: DemoScenario = {
	caption: "Hide recommended videos",
	featureId: "hideSidebarRecommendedVideos",
	id: "hideSidebarRecommendedVideos",
	pageType: "watch",
	run: async (page) => {
		const rail = page.locator(selectors[0]).first();
		await rail.scrollIntoViewIfNeeded();
		await expectElementsNotHidden(page, selectors, { mode: "any" });
		// Narration: the rail on camera before the enable.
		await showCaption(page, "The watch page shows sidebar recommendations");
		await moveToViewportCenter(page);
		await page.waitForTimeout(2000);

		// The enable is the visible change; narration rides through it.
		await showCaption(page, "Enable it and the recommendation rail hides");
		await enableFeature(page, "hideSidebarRecommendedVideos.enabled");

		await expectBodyWithClass(page, bodyClass);
		await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });

		// Trailing beat: pad past the 4 s floor.
		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "hide-recommended-videos"
};
