import type { DemoScenario } from "../types";

import { captioned } from "./captionedHelpers";
import { hideFeatureVideo } from "./hideVideoHelpers";

const clip = hideFeatureVideo({
	caption: "Hide next button",
	configKey: "hideNextButton.enabled",
	controls: true,
	featureId: "hideNextButton",
	id: "hideNext",
	pageType: "watch",
	parkOnSubject: true,
	siteKey: "hide-next-button"
});

/** Hide next button: same bar story. */
export const hideNextButton: DemoScenario = {
	...clip,
	featureId: "hideNextButton",
	run: captioned(clip, "Next button disappears from the control bar")
};
