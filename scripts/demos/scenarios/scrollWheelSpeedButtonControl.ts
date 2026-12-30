import type { Page } from "@playwright/test";

import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { hideCaption, showCaption } from "../captions";

const increaseButtonId = "yte-feature-increasePlaybackSpeedButton-button";
/** One mouse notch in wheel pixels; the shared stepper calibrates the first event to exactly one step. */
const NOTCH = 100;
/** Past the stepper's 250 ms gesture gap, so every notch lands as its own single step. */
const NOTCH_DWELL_MS = 650;

/**
 * Surfaces the controls and parks the pointer on the named speed button,
 * probing the live DOM first: `page.mouse.wheel` dispatches at the pointer
 * position, so a hidden-controls hover would silently wheel over the video
 * instead of the button (the spec's wheelOverButton staging).
 */
async function hoverSpeedButton(page: Page, buttonId: string): Promise<void> {
	await ensurePlayerControlsVisible(page, "watch");
	const button = page.locator(`#${buttonId}`);
	await expect(button).toBeAttached();
	await expect
		.poll(async () => (await button.boundingBox()) !== null, { timeout: 10_000 })
		.toBe(true);
	const box = await button.boundingBox();
	expect(box, `#${buttonId} has no bounding box`).not.toBeNull();
	if (!box) return;
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await page.mouse.move(x, y);
	const hitsButton = await page.evaluate(
		([cx, cy, id]) => {
			const hovered = document.elementFromPoint(cx, cy);
			const target = document.getElementById(id);
			return !!hovered && !!target && (hovered === target || target.contains(hovered));
		},
		[x, y, buttonId] as const
	);
	expect(hitsButton, `the pointer at the ${buttonId} center does not hit the button`).toBe(true);
}

/** Current playback rate of the main video; -1 when the page has no video element. */
function readRate(page: Page): Promise<number> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
		return video ? video.playbackRate : -1;
	});
}

/**
 * Wheel over the speed buttons: unlike the modifier-gated sibling feature,
 * no key is held, the wheel just works while the pointer rests on
 * playbackSpeedButtons' increase button. Audio on: the pitch shift is half
 * the demo. Three notches up prove the feature moved the rate, three back
 * down return it, and the closing notch fails the clip outright when the
 * feature never applied.
 */
export const scrollWheelSpeedButtonControl: FeatureDemo<"scrollWheelSpeedButtonControl"> = {
	base: {
		audio: true,
		caption: "Scroll wheel over speed buttons",
		id: "scrollWheelSpeedButtonControl",
		pageType: "watch",
		run: async (page) => {
			// The wheel targets playbackSpeedButtons' buttons, so they are staged first.
			await setOption(page, "playbackSpeedButtons.button.placement", placementRecord.left);
			await setOption(page, "playbackSpeedButtons.speed", 0.25);
			// Pinned off so no enforced target fights the wheel's writes.
			await disableFeature(page, "playerSpeed.enabled");
			await setOption(page, "scrollWheelSpeedButtonControl.step", 0.25);
			await enableFeature(page, "playbackSpeedButtons.button.enabled");
			await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
			await expectFeatureButtonToBeTruthy(page, increaseButtonId);

			// Config beat: no modifier key, the wheel works over the button as-is.
			await showCaption(page, "Wheel over the + speed button steps the speed");
			await page.waitForTimeout(2000);
			await hideCaption(page);

			await hoverSpeedButton(page, increaseButtonId);
			const baseline = await readRate(page);
			if (baseline < 0) throw new Error("no <video> element to wheel over");

			// Three notches up: speed climbs (OSD pulses, pitch rises).
			await showActionOverlay(page, "Scroll ↑");
			for (let i = 0; i < 3; i++) {
				await page.mouse.wheel(0, -NOTCH);
				await page.waitForTimeout(NOTCH_DWELL_MS);
			}
			// Sanity gate at the midpoint: the feature must have moved the rate.
			await expect.poll(() => readRate(page), { timeout: 5_000 }).toBeGreaterThan(baseline);

			// Three notches back down: the demo returns where it began.
			await hoverSpeedButton(page, increaseButtonId);
			await showActionOverlay(page, "Scroll ↓");
			for (let i = 0; i < 3; i++) {
				await page.mouse.wheel(0, NOTCH);
				await page.waitForTimeout(NOTCH_DWELL_MS);
			}
			await expect.poll(() => readRate(page), { timeout: 5_000 }).toBeCloseTo(baseline, 1);
			await hideActionOverlay(page);

			await showCaption(page, "Back at the starting speed");
			await page.waitForTimeout(2000);
			await hideCaption(page);

			// Closing notch: one step above the baseline. A feature that never
			// applied leaves the rate untouched and fails this final gate.
			await hoverSpeedButton(page, increaseButtonId);
			await showActionOverlay(page, "Scroll ↑");
			await page.mouse.wheel(0, -NOTCH);
			await page.waitForTimeout(NOTCH_DWELL_MS);
			await hideActionOverlay(page);
			await expect.poll(() => readRate(page), { timeout: 5_000 }).toBeCloseTo(baseline + 0.25, 1);
		},
		siteKey: "scroll-wheel-over-speed-buttons"
	},
	featureId: "scrollWheelSpeedButtonControl",
	settings: {
		"scrollWheelSpeedButtonControl.step": {
			/**
			 * Speed change per scroll over the buttons: the step is set
			 * to 0.5, one notch over the increase button moves the rate by
			 * exactly that, and the default 0.25 could never land there.
			 */
			audio: true,
			caption: "Speed step per scroll over buttons",
			id: "swsbSpeedStep",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "playbackSpeedButtons.button.placement", placementRecord.left);
				await setOption(page, "playbackSpeedButtons.speed", 0.25);
				await disableFeature(page, "playerSpeed.enabled");
				await setOption(page, "scrollWheelSpeedButtonControl.step", 0.5);
				await enableFeature(page, "playbackSpeedButtons.button.enabled");
				await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
				await expectFeatureButtonToBeTruthy(page, increaseButtonId);

				// Config beat: the step setting is what this clip proves.
				await showCaption(page, "Each notch over a button changes speed by 0.5x");
				await page.waitForTimeout(2000);
				await hideCaption(page);

				await hoverSpeedButton(page, increaseButtonId);
				const baseline = await readRate(page);
				if (baseline < 0) throw new Error("no <video> element to wheel over");

				// One notch (100 px normalized), no modifier held.
				await showActionOverlay(page, "Scroll ↑");
				await page.mouse.wheel(0, -NOTCH);
				await page.waitForTimeout(NOTCH_DWELL_MS);
				await expect(page.locator("canvas#yte-osd")).toBeVisible({ timeout: 5_000 });
				await hideActionOverlay(page);
				await expect.poll(() => readRate(page), { timeout: 5_000 }).toBeCloseTo(baseline + 0.5, 2);

				await showCaption(page, "One notch moves the speed by a full 0.5x");
				await page.waitForTimeout(3000);
				await hideCaption(page);

				// Final gate: re-asserted after the beat; a feature that never
				// applied leaves the rate at the baseline and fails here.
				await expect.poll(() => readRate(page), { timeout: 5_000 }).toBeCloseTo(baseline + 0.5, 2);
			},
			siteKey: "speed-change-per-scroll-over-buttons"
		}
	}
};
