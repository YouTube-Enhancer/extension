import { placementRecord } from "@/src/utils/_tests/constants";
import { clickFeatureButton, enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

const { left } = placementRecord;
const TRANSCRIPT_PANEL =
	"ytd-engagement-panel-section-list-renderer[target-id=PAmodern_transcript_view]";

/**
 * Open transcript button: the feature places its
 * transcript button (pinned to the left placement, the spec's camera
 * position), a real click opens YouTube's transcript engagement panel.
 * Gate = the panel's visibility attribute flipping to EXPANDED (the
 * spec's).
 */
export const openTranscript: DemoScenario = {
	caption: "Open transcript button",
	featureId: "openTranscriptButton",
	id: "openTranscript",
	pageType: "watch",
	run: async (page) => {
		// Narration: setup while the enables and placement land.
		await showCaption(page, "A transcript button is pinned to the controls");
		await enableFeature(page, "openTranscriptButton.button.enabled");
		await setOption(page, "openTranscriptButton.button.placement", left);

		const button = page.locator("#yte-feature-openTranscriptButton-button");
		await expect(button).toBeAttached({ timeout: 15_000 });
		await page.waitForTimeout(2000);

		// Narration: the click is the trigger for the panel.
		await showCaption(page, "Clicking it opens the transcript panel");
		// Dwell: the click and its gate run fast, so the caption needs a
		// fixed beat of its own before it clears for the hold.
		await page.waitForTimeout(2000);
		await clickFeatureButton(page, "watch", "yte-feature-openTranscriptButton-button", left);
		await expect(page.locator(TRANSCRIPT_PANEL)).toHaveAttribute(
			"visibility",
			"ENGAGEMENT_PANEL_VISIBILITY_EXPANDED",
			{ timeout: 10_000 }
		);
		// The panel opens low on the screen; clear the caption for the hold.
		await hideCaption(page);
		// The open panel is the visible payoff; hold it for the camera.
		await page.waitForTimeout(2500);
	},
	siteKey: "open-transcript-button"
};
