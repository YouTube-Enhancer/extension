import { enableFeature } from "@/src/utils/_tests/features";
import { ensureCaptionsState, expectStableCaptionsState } from "@/src/utils/_tests/player";

import type { DemoScenario } from "../types";

import { captionFor, hideCaption, showCaption } from "../captions";
import { showControls, stageCaptioned } from "./autoCaptionsHelpers";

/**
 * Automatically enable closed captions: captions start
 * off on a captioned video, the feature turns them on — the text appears
 * on camera. Gate = `expectStableCaptionsState(true)` (the spec's).
 */
export const autoEnableCaptions: DemoScenario = {
	caption: "Automatically enable closed captions",
	featureId: "automaticallyEnableClosedCaptions",
	id: "autoEnableCaptions",
	pageType: "watch",
	run: async (page) => {
		await stageCaptioned(page);
		if (!(await ensureCaptionsState(page, false))) {
			throw new Error("captions could not be turned off");
		}
		// The state read is near-instant when the player already reports
		// the target, so dwell here to make the beat readable.
		await captionFor(page, "Captions are off, so the frame stays clear", 2000);
		// Pointer on the player: the control bar (white CC button) is the
		// pre-state on camera — the bar hides itself after idle seconds.
		await showControls(page);
		await page.waitForTimeout(900);

		await showCaption(page, "Enable it and the captions come back");
		await enableFeature(page, "automaticallyEnableClosedCaptions.enabled");
		await expectStableCaptionsState(page, true, { timeout: 15_000 });
		// The gates above resolve fast, so the caption needs its own
		// dwell before it goes away.
		await page.waitForTimeout(2000);
		// Hide before the pointer drops to the control bar again.
		await hideCaption(page);
		await showControls(page);
		await page.waitForTimeout(1200);
	},
	siteKey: "automatically-enable-closed-captions"
};
