import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { freezeAndGetTime, showEndScreen } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { hasRenderedEndScreenCard } from "./endscreenHelpers";

/**
 * Hide end screen cards (spec's strongest test, staged as a video):
 * cards render near the end, playback freezes so the autoplay countdown
 * cannot eat them, then the feature makes them vanish on camera.
 */
export const hideEndScreenCards: DemoScenario = {
	caption: "Hide end screen cards",
	featureId: "hideEndScreenCards",
	id: "hideEndScreenCards",
	pageType: "watch",
	requirements: ["endScreenCards"],
	run: async (page) => {
		const { hideEndScreenCards: feature } = hideFeatureSelectors;
		const { bodyClass, selectors } = feature;
		await showCaption(page, "End screen cards show up as the video ends");
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });

		await showEndScreen(page, "watch");
		await expect
			.poll(() => hasRenderedEndScreenCard(page, selectors), { timeout: 20_000 })
			.toBe(true);
		// Freeze so the cards cannot vanish into the autoplay countdown.
		await freezeAndGetTime(page, "watch");
		await page.waitForTimeout(2200);

		// Caption the hide while the gates prove the cards are gone.
		await showCaption(page, "Turn it on and the cards disappear");
		await enableFeature(page, "hideEndScreenCards.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, selectors, { requireMatch: true });

		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "hide-end-screen-cards"
};
