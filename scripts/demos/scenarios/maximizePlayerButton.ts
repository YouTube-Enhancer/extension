import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Maximize player button: real click; the gate is the
 * `yte-maximized` attribute the spec itself asserts on <body> — the whole
 * page restyles around the enlarged player.
 */
export const maximizePlayerButton: DemoScenario = {
	caption: "Maximize player button",
	featureId: "maximizePlayerButton",
	id: "maximizePlayerButton",
	pageType: "watch",
	run: async (page) => {
		// Narration: setup while the config writes land.
		await showCaption(page, "Maximize button appears in the controls");
		// Dwell: the setup gates run fast, so the caption needs a fixed beat
		// of its own before it clears for the pointer work.
		await page.waitForTimeout(2000);
		await setOption(page, "maximizePlayerButton.button.placement", placementRecord.left);
		await enableFeature(page, "maximizePlayerButton.button.enabled");

		await ensurePlayerControlsVisible(page, "watch");
		await expectFeatureButtonToBeTruthy(page, "yte-feature-maximizePlayerButton-button");
		const button = page.locator("#yte-feature-maximizePlayerButton-button");
		const box = await button.boundingBox();
		if (!box) throw new Error("maximize button has no bounding box");

		// Clear the caption before the pointer reaches into the controls.
		await hideCaption(page);
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await page.waitForTimeout(900);

		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();

		// Narration lands with the click, up through the restyle and hold.
		await showCaption(page, "With maximize on, the page restyles around the player");
		await expect(page.locator("body")).toHaveAttribute("yte-maximized", { timeout: 10_000 });

		await page.waitForTimeout(2200);
		await hideCaption(page);
	},
	siteKey: "maximize-player-button"
};
