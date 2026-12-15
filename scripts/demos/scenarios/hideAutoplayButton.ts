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
import { showControls } from "./hideVideoHelpers";

/**
 * Hide autoplay button: the toggle only genuinely renders (visible,
 * non-folded) on the `autoPlay` fixture — the plain watch fixture keeps
 * it zero-size/hidden, which is exactly the vacuity the gate must not
 * tolerate. Hard `toBeVisible` before the enable, gone after.
 */
export const hideAutoplayButton: DemoScenario = {
	caption: "Hide autoplay button",
	featureId: "hideAutoplayButton",
	id: "hideAutoplay",
	pageType: "watch",
	requirements: ["autoPlay"],
	run: async (page) => {
		const { hideAutoplayButton: feature } = hideFeatureSelectors;
		const { bodyClass, selectors } = feature;
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });

		await showControls(page);
		// Caption the subject while the pointer rests on the chrome.
		await showCaption(page, "The autoplay toggle is still visible");
		const toggle = page.locator(selectors[0]);
		// Real visibility, not just display:none — a folded toggle would
		// let the softer check pass while showing nothing on camera.
		await expect(toggle).toBeVisible({ timeout: 10_000 });
		await page.waitForTimeout(2200);

		// Caption the hide while the gates prove the toggle is gone.
		await showCaption(page, "Autoplay toggle disappears");
		await enableFeature(page, "hideAutoplayButton.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, selectors);

		// Dwell so the caption is readable before the pointer parks.
		await page.waitForTimeout(2200);
		// Caption off before showControls parks the pointer bottom-center.
		await hideCaption(page);
		await showControls(page);
		await page.waitForTimeout(3200);
	},
	siteKey: "hide-autoplay-button"
};
