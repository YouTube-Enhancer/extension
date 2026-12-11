import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";

import type { DemoScenario } from "../types";

const {
	hideShortsHome: { bodyClass, selectors }
} = hideFeatureSelectors;

/**
 * Hide Shorts on the home feed (plan 002 Step 8): the shelf is scrolled
 * into frame first, so its disappearance (and the feed closing the gap) is
 * what the camera sees. Gates on both sides: the shelf must be visible
 * BEFORE the enable — a home feed without a Shorts shelf would otherwise
 * record a demo of nothing — and hidden after it.
 */
export const hideShorts: DemoScenario = {
	caption: "Hide Shorts on the home feed",
	featureId: "hideShorts",
	id: "hideShorts",
	pageType: "home",
	run: async (page) => {
		// Before-state: get the shelf on camera and prove it is there. A feed
		// without a shelf fails here rather than recording a demo of nothing.
		const shelf = page.locator(selectors[0]).first();
		await shelf.scrollIntoViewIfNeeded();
		await expectElementsNotHidden(page, selectors, { mode: "any" });
		await page.mouse.move(640, 360, { steps: 8 });
		await page.waitForTimeout(2400);

		await enableFeature(page, "hideShorts.home.enabled");

		// Sanity gates: the body class is the feature's own signal, and
		// requireMatch keeps the hide from passing vacuously on an empty feed.
		await expectBodyWithClass(page, bodyClass);
		await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });

		await page.waitForTimeout(2400);
	},
	siteKey: "hide-on-home-feed"
};
