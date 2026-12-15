import { placementRecord } from "@/src/utils/_tests/constants";
import { clickFeatureButton, enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

const { right } = placementRecord;

/**
 * Mono to stereo button: the button lands in the
 * player controls (pinned right, the spec's position) — a real hover on
 * the bottom strip makes the bar (and the button) render, the pre-state
 * reads aria-checked=false, the click flips it to true. Gate = the
 * spec's attribute flip; silent by the same engine/tap contention that
 * silences volumeBoost (the spec runs untapped).
 */
export const monoToStereo: DemoScenario = {
	caption: "Mono to stereo button",
	featureId: "monoToStereoButton",
	id: "monoToStereo",
	pageType: "watch",
	run: async (page) => {
		// Narration: setup while the enables and placement land.
		await showCaption(page, "Stereo button appears in the controls");
		// Dwell: the setup gates run fast, so the caption needs a fixed beat
		// of its own before it clears for the pointer work.
		await page.waitForTimeout(2000);
		await enableFeature(page, "monoToStereoButton.button.enabled");
		await setOption(page, "monoToStereoButton.button.placement", right);

		const button = page.locator("#yte-feature-monoToStereoButton-button");
		await expect(button).toBeAttached({ timeout: 15_000 });
		// Real pointer into the bottom strip so the bar renders natively —
		// clickFeatureButton is programmatic and would leave the button
		// display:none behind a force-shown bar (probed).
		const player = page.locator("#movie_player");
		const box = await player.boundingBox();
		// The pointer heads to the bottom center; clear the caption first.
		await hideCaption(page);
		if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40, { steps: 8 });
		await expect(button).toBeVisible({ timeout: 10_000 });
		await expect(button).toHaveAttribute("aria-checked", "false");
		// Narration: the pre-state, up through the click that flips it.
		await showCaption(page, "With stereo off, the button reads unchecked");
		await page.waitForTimeout(2000);

		await clickFeatureButton(page, "watch", "yte-feature-monoToStereoButton-button", right);
		await expect(button).toHaveAttribute("aria-checked", "true");
		// Narration: the checked button in the live bar is the visible state.
		await showCaption(page, "With stereo on, the button reads checked");
		await page.waitForTimeout(2200);
		await hideCaption(page);
	},
	siteKey: "mono-to-stereo-button"
};
