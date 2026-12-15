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

const {
	hideArtificialIntelligence: { bodyClass, selectors }
} = hideFeatureSelectors;

/**
 * Hide AI features: the rule covers many entrances — player/description
 * chat-entrypoint buttons, description youchat sections, the PAyouchat
 * panel, search AI, live-chat AI (probe found the entrypoint buttons
 * and description sections present on the default watch fixture; only
 * the video summary was absent). The pre-gate demands a genuinely
 * visible subject (mode "any" + requireMatch), so a build with no AI
 * entrance on camera fails instead of recording nothing.
 */
export const hideArtificialIntelligence: DemoScenario = {
	caption: "Hide AI features",
	featureId: "hideArtificialIntelligence",
	id: "hideArtificialIntelligence",
	pageType: "watch",
	run: async (page) => {
		await showCaption(page, "AI buttons and sections are still on screen");
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });
		// Subject genuinely visible before the enable (the probe found the
		// entrypoint buttons in view without any scrolling — no scroll
		// needed, and scrollIntoViewIfNeeded would stall on the collapsed
		// description's actionability wait).
		await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
		await page.waitForTimeout(2200);

		// Caption the hide while the gates prove the entrances are gone.
		await showCaption(page, "Every AI entry point disappears");
		await enableFeature(page, "hideArtificialIntelligence.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });

		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	siteKey: "hide-ai"
};
