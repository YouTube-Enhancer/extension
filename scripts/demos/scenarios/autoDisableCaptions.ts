import { enableFeature } from "@/src/utils/_tests/features";
import { ensureCaptionsState, expectStableCaptionsState } from "@/src/utils/_tests/player";

import type { DemoScenario } from "../types";

import { captionFor, hideCaption, showCaption } from "../captions";
import { showControls, stageCaptioned } from "./autoCaptionsHelpers";

/**
 * Automatically disable closed captions: stage a
 * captioned video, turn captions ON so they are visibly burned into the
 * frame, then let the feature switch them off. Gate =
 * `expectStableCaptionsState(false)` (the spec's: captions must stay
 * off, not just flicker).
 */
export const autoDisableCaptions: DemoScenario = {
	caption: "Automatically disable closed captions",
	featureId: "automaticallyDisableClosedCaptions",
	id: "autoDisableCaptions",
	pageType: "watch",
	run: async (page) => {
		await stageCaptioned(page);
		if (!(await ensureCaptionsState(page, true))) {
			throw new Error("captions could not be turned on");
		}
		// The state read is near-instant when the player already reports
		// the target, so dwell here to make the beat readable.
		await captionFor(page, "Captions are on, so text sits over the video", 2000);
		// Hold the pointer on the player so the control bar (and its blue
		// CC button) is on camera for the pre-state beat — the bar hides
		// itself after a few idle seconds.
		await showControls(page);
		await page.waitForTimeout(900);

		await showCaption(page, "Turn it on and the captions switch off");
		await enableFeature(page, "automaticallyDisableClosedCaptions.enabled");
		await expectStableCaptionsState(page, false, { timeout: 15_000 });
		// The gates above resolve fast, so the caption needs its own
		// dwell before it goes away.
		await page.waitForTimeout(2000);
		// Hide before the pointer drops to the control bar again.
		await hideCaption(page);
		await showControls(page);
		await page.waitForTimeout(1200);
	},
	siteKey: "automatically-disable-closed-captions"
};
