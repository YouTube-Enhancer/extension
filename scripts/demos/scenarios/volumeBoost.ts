import type { Page } from "@playwright/test";

import { expectFeatureButtonToBeFalsy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { clickFeatureButton, enableFeature, setOption } from "@/src/utils/_tests/features";
import { dbToLinear } from "@/src/utils/misc";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { hideCaption, showCaption } from "../captions";

const { right } = placementRecord;
const AMOUNT_DB = 10;
const BUTTON_ID = "yte-feature-volumeBoostButton-button";

/** The gain node the feature writes to (the spec's read). */
function readBoostGain(page: Page): Promise<null | number> {
	return page.evaluate(() => window.engine?.volumeGain?.gain?.value ?? null);
}

/** Parks the pointer on the control bar (the bar and its buttons only stay up while the chrome is hovered). */
async function restOnChrome(page: Page): Promise<void> {
	const bar = page.locator(".ytp-chrome-bottom");
	const box = await bar.boundingBox().catch(() => null);
	if (!box || box.height === 0) return;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
}

/**
 * One wheel notch dispatched on the boost button itself — the feature's
 * stepper listens on the button, not the player container (the spec's
 * note), and this is what raises the on-screen dB OSD.
 */
async function wheelOnBoostButton(page: Page): Promise<void> {
	await page.evaluate(() => {
		const button = document.getElementById("yte-feature-volumeBoostButton-button");
		if (!button) throw new Error("boost button missing");
		button.dispatchEvent(
			new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaMode: 0, deltaY: -120 })
		);
	});
}

/**
 * Volume boost: per-video mode with the boost button
 * pinned right. The first cut flashed the button for a millisecond —
 * the chrome fades unless the pointer rests ON it — so every beat now
 * parks the pointer on the bar. Click turns the gain up (gate =
 * `dbToLinear(clampDb(10))`, the spec's math), then a wheel notch over
 * the button raises the extension's dB OSD (`canvas#yte-osd`, the
 * spec's gate) — that OSD is the visible proof. Silent by necessity:
 * the recorder's audio tap and the feature's engine both call
 * createMediaElementSource on the same element, which YouTube's audio
 * stack allows only once (probed: with the tap installed the gain never
 * appears).
 */
export const volumeBoost: FeatureDemo<"volumeBoost"> = {
	base: {
		caption: "Volume boost button",
		id: "volumeBoost",
		pageType: "watch",
		run: async (page) => {
			await enableFeature(page, "volumeBoost.enabled");
			await setOption(page, "volumeBoost.mode", "per_video");
			await setOption(page, "volumeBoost.amount", AMOUNT_DB);
			await setOption(page, "volumeBoost.button.placement", right);
			// Config beat: mode and amount, stated before any pointer work.
			await showCaption(page, "Sets a +10 dB boost with a toggle in the controls");
			// Dwell: the attach gate below is fast, so the caption needs a
			// fixed beat of its own.
			await page.waitForTimeout(2000);

			const button = page.locator("#yte-feature-volumeBoostButton-button");
			await expect(button).toBeAttached({ timeout: 15_000 });

			// Caption off: everything below parks the pointer on the control bar.
			await hideCaption(page);

			// Park on the chrome, then on the button itself, so the bar stays
			// up through every gate and beat.
			await restOnChrome(page);
			await expect(button).toBeVisible({ timeout: 10_000 });
			const buttonBox = await button.boundingBox();
			if (buttonBox) {
				await page.mouse.move(
					buttonBox.x + buttonBox.width / 2,
					buttonBox.y + buttonBox.height / 2,
					{ steps: 6 }
				);
			}
			// Pre-state on camera: unchecked, bar up.
			await page.waitForTimeout(900);

			await clickFeatureButton(page, "watch", "yte-feature-volumeBoostButton-button", right);
			await expect
				.poll(() => readBoostGain(page), { timeout: 10_000 })
				.toBeCloseTo(dbToLinear(AMOUNT_DB), 5);
			await expect(button).toHaveAttribute("aria-checked", "true");

			// The OSD only fires on a wheel notch over the button — that dB
			// readout is the demo's visible moment (no pre-gate: a fresh page
			// has no OSD canvas yet).
			await expect(page.locator("canvas#yte-osd")).not.toBeAttached();
			await showActionOverlay(page, "Scroll ↑");
			await wheelOnBoostButton(page);
			await expect(page.locator("canvas#yte-osd")).toBeVisible({ timeout: 5_000 });
			await hideActionOverlay(page);

			// Keep the chrome (and the checked button) alive through the OSD beat.
			if (buttonBox) {
				await page.mouse.move(buttonBox.x + 6, buttonBox.y + 6, { steps: 4 });
				await page.waitForTimeout(500);
				await page.mouse.move(
					buttonBox.x + buttonBox.width / 2,
					buttonBox.y + buttonBox.height / 2,
					{ steps: 4 }
				);
			}
			// Closing beat: the checked toggle is the end state to read.
			await showCaption(page, "With boost checked, +10 dB on this video");
			await page.waitForTimeout(2200);
			await hideCaption(page);
		},
		siteKey: "volume-boost"
	},
	featureId: "volumeBoost",
	settings: {
		/**
		 * Volume boost modes: global (the default) applies the boost to
		 * everything with NO button on camera — gate = gain up + button absent;
		 * switching to per-video then makes the toggle materialize, which is
		 * the visible difference between the two modes (the mode setting page
		 * the amount demo never showed).
		 */
		"volumeBoost.mode": {
			caption: "Volume boost modes",
			id: "volumeBoostMode",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "volumeBoost.amount", AMOUNT_DB);
				await setOption(page, "volumeBoost.button.placement", "player_controls_right");
				// Config beat: global mode is what the first half demonstrates.
				await showCaption(page, "Global mode boosts everywhere, with no button");

				// Pre: no boost, no button.
				await expectFeatureButtonToBeFalsy(page, BUTTON_ID);
				await page.waitForTimeout(2100);

				// Caption off: everything below parks the pointer on the control bar.
				await hideCaption(page);
				await restOnChrome(page);

				// Global mode: the gain applies immediately and needs no button.
				await enableFeature(page, "volumeBoost.enabled");
				await expect
					.poll(() => readBoostGain(page), { timeout: 10_000 })
					.toBeCloseTo(dbToLinear(AMOUNT_DB), 5);
				await expectFeatureButtonToBeFalsy(page, BUTTON_ID);
				// No wheel/OSD beat here: the boost wheel listener lives on the
				// toggle button, which does not render in global mode (probed at
				// record time: a player-center wheel raised no OSD). The parked
				// chrome plus the gain gate above are this half's proof.
				await page.waitForTimeout(1400);

				// Per-video mode: the toggle appears (mode = the visible switch).
				await showCaption(page, "Per-video mode, so the toggle button appears");
				await page.waitForTimeout(2000);

				// Caption off: everything below parks the pointer on the control bar.
				await hideCaption(page);
				await restOnChrome(page);
				await setOption(page, "volumeBoost.mode", "per_video");
				const button = page.locator(`#${BUTTON_ID}`);
				await expect(button).toBeVisible({ timeout: 10_000 });
				const buttonBox = await button.boundingBox();
				if (buttonBox) {
					await page.mouse.move(
						buttonBox.x + buttonBox.width / 2,
						buttonBox.y + buttonBox.height / 2,
						{ steps: 6 }
					);
				}
				// Pre-state on camera: unchecked, bar up.
				await page.waitForTimeout(900);

				await page.waitForTimeout(2400);
				await hideCaption(page);
			},
			siteKey: "volume-boost-mode"
		}
	}
};
