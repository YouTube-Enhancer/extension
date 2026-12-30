import {
	expectFeatureButtonToBeIn,
	expectFeatureButtonToBeTruthy
} from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { localeText } from "@/src/utils/_tests/locale";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { expect } from "@/tests/harness";
import { getExtensionOrigin } from "@/tests/harness/context";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Comfy defaults (#512): the preset is a settings action on the options page,
 * not a feature, so this clip is filed under its own id rather than a feature
 * id. The click happens on the options page in the same recorded tab, then
 * the watch page proves the outcome: the screenshot and playback-speed
 * buttons the preset places below the player are there, inside the
 * below-player container (`placementSelectors.below_player`), which is the
 * gate that cannot pass on the shipped defaults alone.
 */
export const comfyDefaults: DemoScenario = {
	caption: "Comfy defaults preset",
	featureId: "comfyDefaults",
	id: "comfyDefaults",
	pageType: "watch",
	run: async (page) => {
		await showCaption(page, "One click applies the Comfy defaults preset");
		await page.waitForTimeout(2000);
		await hideCaption(page);

		const watchUrl = page.url();
		const origin = await getExtensionOrigin(page.context());
		await page.goto(`${origin}/src/pages/options/index.html`, {
			waitUntil: "domcontentloaded"
		});
		const comfyButton = page.locator("#comfy_defaults_button");
		await expect(comfyButton).toBeVisible({ timeout: 15_000 });
		await comfyButton.click();
		// Gate 1: the preset's own success notification on the options page.
		await expect(
			page
				.locator("#notifications > div")
				.getByText(localeText("pages.options.extras.bottomButtons.comfyDefaults.success"))
		).toBeVisible({ timeout: 15_000 });

		await showCaption(page, "Screenshot and speed buttons appear below the player");
		await page.waitForTimeout(2000);
		await hideCaption(page);

		await page.goto(watchUrl, { waitUntil: "domcontentloaded" });
		await navigateToPageType(page, "watch");

		// Gate 2: both preset-placed buttons render in the below-player container.
		await expectFeatureButtonToBeIn(
			page,
			"yte-feature-screenshotButton-button",
			placementRecord.below
		);
		await expectFeatureButtonToBeIn(
			page,
			"yte-feature-increasePlaybackSpeedButton-button",
			placementRecord.below
		);
		await expectFeatureButtonToBeTruthy(page, "yte-feature-screenshotButton-button");

		const screenshotButton = page.locator("#yte-feature-screenshotButton-button");
		await screenshotButton.scrollIntoViewIfNeeded();
		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	siteKey: "comfy-defaults"
};
