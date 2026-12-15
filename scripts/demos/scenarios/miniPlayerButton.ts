import { placementRecord } from "@/src/utils/_tests/constants";
import { clickFeatureButton, enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { expectMiniPlayerActive } from "./miniPlayer";

const { right } = placementRecord;

/**
 * Mini player button: the feature's button (pinned
 * right, the spec's camera position) is clicked for real and the player
 * lifts into the mini overlay. Both mini features are enabled together —
 * the same pairing the timestampPeek spec uses when it needs a live mini
 * player — and the gate is the spec's active triple.
 */
export const miniPlayerButton: DemoScenario = {
	caption: "Mini player button",
	featureId: "miniPlayerButton",
	id: "miniPlayerButton",
	pageType: "watch",
	run: async (page) => {
		// Narration: setup while the enables and placement land.
		await showCaption(page, "Mini button is pinned to the player controls");
		await enableFeature(page, "miniPlayer.enabled");
		await enableFeature(page, "miniPlayerButton.button.enabled");
		await setOption(page, "miniPlayerButton.button.placement", right);

		const button = page.locator("#yte-feature-miniPlayerButton-button");
		await expect(button).toBeAttached({ timeout: 15_000 });
		await page.waitForTimeout(2000);

		// Narration: the click is the trigger for the pop-up.
		await showCaption(page, "Clicking it lifts the player into the mini");
		await clickFeatureButton(page, "watch", "yte-feature-miniPlayerButton-button", right);
		await expectMiniPlayerActive(page);
		// The floating mini player is the payoff; hold it on camera.
		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "mini-player-button"
};
