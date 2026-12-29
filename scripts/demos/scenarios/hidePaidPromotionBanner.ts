import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { waitForPaidPromotionOverlay } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Hide paid promotion banner: the disclosure overlay lives on the player
 * of a video that declares paid promotion. The demo's designated page is
 * the registry watch fixture carrying the `paidPromotionOverlay` fixture
 * capability (declared once in `pageFixtures`, selected here by
 * `requirements`); the declared capability only VERIFIES the chip there —
 * it never substitutes another video. `run` starts on that fixture,
 * proves the chip on camera, then enables.
 */
export const hidePaidPromotionBanner: DemoScenario = {
	capabilities: ["paidPromotionOverlay"],
	caption: "Hide paid promotion banner",
	designatedPageType: "watch",
	featureId: "hidePaidPromotionBanner",
	id: "hidePaidPromotionBanner",
	pageType: "watch",
	requirements: ["paidPromotionOverlay"],
	run: async (page) => {
		const { hidePaidPromotionBanner: feature } = hideFeatureSelectors;
		const { bodyClass, selectors } = feature;
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });

		// The chip only shows shortly after playback starts (probed: it
		// expands on the first control wakes, then stays collapsed), and the
		// driver has already started this page playing — reload the SAME
		// designated page so the poll below catches its opening window.
		await page.reload({ waitUntil: "domcontentloaded" });
		await page.waitForTimeout(1000);
		const overlay = page.locator(".ytp-paid-content-overlay");
		// The disclosure chip renders with the player controls and collapses
		// when they hide (probed), so wake them via the shared poll (one
		// attempt per poll round, 20 s budget) and wait for the chip's box.
		await expect.poll(() => waitForPaidPromotionOverlay(page, 1), { timeout: 20_000 }).toBe(true);
		await expect(overlay).toBeVisible({ timeout: 10_000 });
		await showCaption(page, "A paid promotion banner shows on the player");
		await page.waitForTimeout(2400);

		await enableFeature(page, "hidePaidPromotionBanner.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, selectors, { requireMatch: true });
		// The overlay dropped on camera; the caption swaps to the after-state.
		await showCaption(page, "Banner disappears from the player");

		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "hide-paid-promotion-banner"
};
