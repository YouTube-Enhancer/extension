import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden
} from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { freezeAndGetTime, showEndScreen } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { hasRenderedEndScreenCard, showControls } from "./endscreenHelpers";

const { right } = placementRecord;

/**
 * Hide end screen cards button: the creator cards are up (frozen
 * mid-video so they cannot age out), the feature adds its toggle to the
 * right of the control bar, and clicking it removes the cards — button
 * appearing and cards vanishing in one clip. No ended-mode here: the
 * cards are replaced by YouTube's fullscreen grid the moment the video
 * ends (probe: cardCount 4 → 0 at ended-mode), so the freeze IS the
 * staging.
 */
export const hideEndScreenCardsButton: DemoScenario = {
	caption: "Hide end screen cards button",
	featureId: "hideEndScreenCardsButton",
	id: "hideEndScreenCardsButton",
	pageType: "watch",
	run: async (page) => {
		const { hideEndScreenCards: cards } = hideFeatureSelectors;
		await showCaption(page, "End screen cards show up as the video ends");
		await expectBodyWithoutClass(page, cards.bodyClass, { timeout: 10_000 });

		await showEndScreen(page, "watch");
		await expect
			.poll(() => hasRenderedEndScreenCard(page, cards.selectors), { timeout: 15_000 })
			.toBe(true);
		// Freeze so the cards cannot be replaced by the ended-mode grid.
		await freezeAndGetTime(page, "watch");
		// Dwell so the caption is readable before the pointer parks.
		await page.waitForTimeout(2200);
		// Caption off before showControls parks the pointer bottom-center.
		await hideCaption(page);
		await showControls(page);
		await page.waitForTimeout(700);

		// Caption the button and the click while the gates run.
		await showCaption(page, "One click on the toggle hides the cards");
		await enableFeature(page, "hideEndScreenCardsButton.button.enabled");
		await setOption(page, "hideEndScreenCardsButton.button.placement", right);
		const button = page.locator("#yte-feature-hideEndScreenCardsButton-button");
		await expect(button).toBeVisible({ timeout: 10_000 });

		// Real pointer click (mirrors flipVideoHorizontal): the viewer sees the
		// travel to the toggle, not a synthetic evaluate click.
		const box = await button.boundingBox();
		if (!box) throw new Error("hide end screen cards button has no bounding box");
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await page.waitForTimeout(900);
		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();
		await expectBodyWithClass(page, cards.bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, cards.selectors, { requireMatch: true });

		// Dwell so the caption is readable before the pointer parks.
		await page.waitForTimeout(2200);
		// Caption off before showControls parks the pointer bottom-center.
		await hideCaption(page);
		await showControls(page);
		await page.waitForTimeout(4000);
	},
	siteKey: "hide-end-screen-cards-button"
};
