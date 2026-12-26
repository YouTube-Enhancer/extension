import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { stagedUrl } from "./feedScanHelpers";

/**
 * Hide paid promotion banner: the disclosure overlay lives on the
 * player of a video that declares paid promotion, so `setup` walks the
 * fixture plus related videos until one shows it, and `run` reopens
 * that exact video.
 */
export const hidePaidPromotionBanner: DemoScenario = {
	caption: "Hide paid promotion banner",
	featureId: "hidePaidPromotionBanner",
	id: "hidePaidPromotionBanner",
	pageType: "watch",
	run: async (page) => {
		const staged = stagedUrl.get("hidePaidPromotionBanner");
		if (staged === undefined) throw new Error("hidePaidPromotionBanner: setup staged no video");
		const { hidePaidPromotionBanner: feature } = hideFeatureSelectors;
		const { bodyClass, selectors } = feature;
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });

		await page.goto(staged, { timeout: 60_000, waitUntil: "domcontentloaded" });
		const overlay = page.locator(".ytp-paid-content-overlay");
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
	setup: async (page) => {
		await navigateToPageType(page, "watch");
		const overlay = page.locator(".ytp-paid-content-overlay");
		for (let attempt = 0; attempt < 25; attempt++) {
			await page.waitForTimeout(3000);
			if (await overlay.isVisible().catch(() => false)) {
				stagedUrl.set("hidePaidPromotionBanner", page.url());
				return;
			}
			const related = page.locator("#related a#video-title, #related ytd-compact-video-renderer a");
			// Walk down the rail instead of always taking the first entry (on a
			// fresh watch page that is usually the video just left).
			const next = (await related.count()) > attempt ? related.nth(attempt) : related.first();
			if ((await next.count()) === 0) break;
			await next.evaluate((el) => (el as HTMLAnchorElement).click()).catch(() => undefined);
			await page.waitForTimeout(2500);
		}
		throw new Error(
			"hidePaidPromotionBanner: no paid-promotion overlay on the fixture or 24 related videos"
		);
	},
	siteKey: "hide-paid-promotion-banner"
};
