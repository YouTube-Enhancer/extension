import type { DemoScenario } from "../types";

import { captioned } from "./captionedHelpers";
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
	run: captioned(clip, "Fullscreen button disappears from the control bar")
};
