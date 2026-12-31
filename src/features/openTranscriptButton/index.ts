import { createFeature } from "@/src/features/_registry/createFeature";
import {
	addFeatureButton,
	getFeatureButton,
	removeFeatureButton
} from "@/src/features/buttonController";
import { waitForElement } from "@/src/utils/dom/wait";

import { metadata } from "./index.metadata";

function transcriptButtonClickerListener() {
	const transcriptButton = document.querySelector<HTMLButtonElement>(
		"ytd-video-description-transcript-section-renderer button"
	);
	if (!transcriptButton) return;
	transcriptButton.click();
}

export default createFeature({
	...metadata,
	buttons: [
		{
			add: async ({ button: { fullscreenPlacement, placement } }) => {
				// shouldRender already verified this element exists; do a fast synchronous lookup
				// instead of a second waitForElement (which would duplicate its bounded wait).
				const transcriptButton = document.querySelector<HTMLButtonElement>(
					"ytd-video-description-transcript-section-renderer button"
				);
				const transcriptButtonMenuItem = getFeatureButton("openTranscriptButton");
				// If the transcript button is not found and the "openTranscriptButton" menu item exists, remove the transcript button menu item
				if (!transcriptButton && transcriptButtonMenuItem)
					removeFeatureButton("openTranscriptButton");
				// If the transcript button isn't found return
				if (!transcriptButton) return;
				// If the transcript button is found and the "openTranscriptButton" menu item does not exist, add the transcript button menu item
				await addFeatureButton({
					buttonName: "openTranscriptButton",
					fullscreenPlacement,
					listener: transcriptButtonClickerListener,
					placement
				});
			},
			name: "openTranscriptButton",
			shouldRender: async () => {
				// Page content (the description's transcript section), not player-owned:
				// stays a generic wait. The wait is mutation-driven, so it resolves the moment
				// the section stamps in; still absent after it, this page has no transcript and
				// the verdict is final for the pass (the `page` gate kind keeps placement from
				// scheduling rechecks that would re-derive the same answer every 3s).
				const transcriptButton = await waitForElement(
					"ytd-video-description-transcript-section-renderer button",
					1000,
					"optional"
				);
				return !!transcriptButton;
			}
		}
	]
});
