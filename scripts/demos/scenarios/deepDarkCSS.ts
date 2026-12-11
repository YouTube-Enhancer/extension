import { enableFeature } from "@/src/utils/_tests/features";
import { deepDarkCssID } from "@/src/utils/constants";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

/**
 * Deep Dark theme (plan 002 Step 8): the whole page restyles when the
 * feature injects its preset `<style>`. The gate is that style tag existing
 * (the same proof the spec uses); the visual before/after is the demo.
 */
export const deepDarkCSS: DemoScenario = {
	caption: "Deep Dark theme",
	featureId: "deepDarkCSS",
	id: "deepDarkCSS",
	pageType: "watch",
	run: async (page) => {
		// Clean opening beat: pointer off the player so no controls float over
		// the "before" state.
		await page.mouse.move(10, 400, { steps: 8 });
		await page.waitForTimeout(2400);

		await enableFeature(page, "deepDarkCSS.enabled");

		// Sanity gate: the injected style tag is the feature's whole effect.
		await expect
			.poll(async () => page.locator(`#${deepDarkCssID}`).count(), { timeout: 10_000 })
			.toBe(1);

		// Trailing beat: let the restyled page sit on camera.
		await page.waitForTimeout(2400);
	},
	siteKey: "deep-dark-theme"
};
