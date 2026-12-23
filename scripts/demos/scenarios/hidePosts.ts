import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { scaleFrom720 } from "../viewport";

const POST_SELECTOR = "ytd-rich-section-renderer:has([is-post])";

/**
 * Hide posts (re-attempt after the maintainer saw posts back in the
 * feed): community posts interleave into the home feed rather than
 * sitting at the top, so the scenario scrolls screen by screen until one
 * renders (the v2 scan's ten-screen cap), then does the hide-feature
 * dance — subject on camera, enable, shelf vanishes. No post after the
 * cap fails by name (the honest C fallback, not a video of nothing).
 */
export const hidePosts: DemoScenario = {
	caption: "Hide posts",
	featureId: "hidePosts",
	id: "hidePosts",
	pageType: "home",
	run: async (page) => {
		const { hidePosts: feature } = hideFeatureSelectors;
		const { bodyClass, selectors } = feature;
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });
		await showCaption(page, "Looking for a community post in the feed");
		// Hold the caption before the scan: a post already in the fresh DOM
		// ends it on the first check, before any wheel step has waited.
		await page.waitForTimeout(2400);

		// Progressive scan: posts sit deeper in the feed — smaller steps,
		// shorter settles, more screens, all inside the clip budget
		// (the previous ten-screen/700 ms scan found none).
		const firstPost = page.locator(POST_SELECTOR).first();
		let screens = 0;
		while ((await firstPost.count()) === 0 && screens < 14) {
			await page.mouse.wheel(0, scaleFrom720(page, 1300));
			await page.waitForTimeout(400);
			screens += 1;
		}
		if ((await firstPost.count()) === 0) {
			throw new Error(
				`no ${POST_SELECTOR} after ${screens} screens — posts absent from this feed again (C fallback)`
			);
		}
		await hideCaption(page);
		await firstPost.scrollIntoViewIfNeeded();
		// Non-vacuity: the shelf is on screen BEFORE the enable.
		await expectElementsNotHidden(page, selectors);
		await page.waitForTimeout(900);

		await showCaption(page, "Community post shelf disappears from the feed");
		await enableFeature(page, "hidePosts.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, selectors);
		// The shelf vanishing from the feed is the beat; hold it.
		await page.waitForTimeout(2200);
		await hideCaption(page);
	},
	siteKey: "hide-posts"
};
