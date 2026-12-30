import type { Page } from "@playwright/test";

import { placementRecord } from "@/src/utils/_tests/constants";
import { clickFeatureButton, enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

const { right } = placementRecord;

/** The conversion state the engine reports (window.engine.monoEnabled, the spec's probe). */
async function isMonoEnabled(page: Page): Promise<boolean> {
	return page.evaluate(() => !!window.engine?.monoEnabled);
}

/**
 * Mono to stereo button: the button lands in the player controls (pinned
 * right, the spec's position) — a real hover on the bottom strip makes the
 * bar (and the button) render, the pre-state reads aria-checked=false, the
 * click flips it to true. Gate = the spec's attribute flip plus the engine
 * read; audio on, recorded through the engine graph (the demo tap routes
 * through `window.engine`, see installAudioTap in runScenario), so the
 * converted sound is what lands on camera. The enableByDefault clip proves
 * the option instead: checking it with no click turns the conversion on
 * for the current video, gated on the same aria flip plus the engine read.
 */
export const monoToStereoButton: FeatureDemo<"monoToStereoButton"> = {
	base: {
		audio: true,
		caption: "Mono to stereo button",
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

			// Park the real pointer on the button so the checked flip reads on camera.
			const buttonBox = await button.boundingBox();
			if (buttonBox)
				await page.mouse.move(
					buttonBox.x + buttonBox.width / 2,
					buttonBox.y + buttonBox.height / 2,
					{
						steps: 10
					}
				);
			await page.waitForTimeout(900);

			await clickFeatureButton(page, "watch", "yte-feature-monoToStereoButton-button", right);
			await expect(button).toHaveAttribute("aria-checked", "true");
			// Narration: the checked button in the live bar is the visible state.
			await showCaption(page, "With stereo on, the button reads checked");
			await page.waitForTimeout(2200);
			await hideCaption(page);
		},
		siteKey: "mono-to-stereo-button"
	},
	featureId: "monoToStereoButton",
	settings: {
		"monoToStereoButton.enableByDefault": {
			audio: true,
			caption: "Enable stereo by default",
			id: "monoToStereoEnableByDefault",
			pageType: "watch",
			requirements: ["monoAudio"],
			run: async (page) => {
				// Narration: setup while the enables and placement land.
				await showCaption(page, "Stereo can start on without a click");
				// Dwell: the setup gates run fast, so the caption needs a fixed beat
				// of its own before it clears for the pointer work.
				await page.waitForTimeout(2000);
				await enableFeature(page, "monoToStereoButton.button.enabled");
				await setOption(page, "monoToStereoButton.button.placement", right);
				// Pin the option off so the unchecked pre-state below is the option's doing.
				await setOption(page, "monoToStereoButton.enableByDefault", false);

				const button = page.locator("#yte-feature-monoToStereoButton-button");
				await expect(button).toBeAttached({ timeout: 15_000 });
				// Real pointer into the bottom strip so the bar renders natively (base clip, probed).
				const player = page.locator("#movie_player");
				const box = await player.boundingBox();
				// The pointer heads to the bottom center; clear the caption first.
				await hideCaption(page);
				if (box)
					await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40, { steps: 8 });
				await expect(button).toBeVisible({ timeout: 10_000 });
				await expect(button).toHaveAttribute("aria-checked", "false");
				await expect.poll(() => isMonoEnabled(page), { timeout: 5_000 }).toBe(false);
				// Narration: the pre-state, up through the option write that flips it.
				await showCaption(page, "With the default off, stereo starts unchecked");
				await page.waitForTimeout(2000);
				// Fresh pointer over the button: YouTube autohides the bar a few seconds
				// after the last move, so re-hovering here keeps it on camera for the flip.
				const buttonBox = await button.boundingBox();
				if (buttonBox)
					await page.mouse.move(
						buttonBox.x + buttonBox.width / 2,
						buttonBox.y + buttonBox.height / 2,
						{
							steps: 10
						}
					);
				await page.waitForTimeout(900);

				// No click: checking the option turns the conversion on for this video
				// (the spec's onConfigChange beat). Gates: the engine read and the
				// button flip it syncs — either failing fails the run.
				await setOption(page, "monoToStereoButton.enableByDefault", true);
				await expect
					.poll(() => isMonoEnabled(page), { intervals: [500], timeout: 10_000 })
					.toBe(true);
				await expect(button).toHaveAttribute("aria-checked", "true", { timeout: 10_000 });
				// Re-hover before the dwell so the autohide timer resets and the checked
				// button stays visible for the whole final beat.
				if (buttonBox)
					await page.mouse.move(
						buttonBox.x + buttonBox.width / 2,
						buttonBox.y + buttonBox.height / 2,
						{
							steps: 2
						}
					);
				// Narration: the checked button in the live bar is the visible state.
				await showCaption(page, "The default now turns stereo on by itself");
				await page.waitForTimeout(2200);
				await hideCaption(page);
			},
			siteKey: "enable-stereo-by-default"
		}
	}
};
