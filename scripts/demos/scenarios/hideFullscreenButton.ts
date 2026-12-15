import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { hideFeatureVideo } from "./hideVideoHelpers";

const clip = hideFeatureVideo({
	caption: "Hide fullscreen button",
	configKey: "hideFullscreenButton.enabled",
	controls: true,
	featureId: "hideFullscreenButton",
	id: "hideFullscreen",
	pageType: "watch",
	siteKey: "hide-fullscreen-button"
});

/** Hide fullscreen button: same bar story. */
export const hideFullscreenButton: DemoScenario = {
	...clip,
	featureId: "hideFullscreenButton",
	// The helper owns the phases, so one caption spans the whole clip.
	run: async (page) => {
		await showCaption(page, "Fullscreen button disappears from the control bar");
		await clip.run(page);
		await hideCaption(page);
	}
};
