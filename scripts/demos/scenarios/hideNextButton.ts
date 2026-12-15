import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { hideFeatureVideo } from "./hideVideoHelpers";

const clip = hideFeatureVideo({
	caption: "Hide next button",
	configKey: "hideNextButton.enabled",
	controls: true,
	featureId: "hideNextButton",
	id: "hideNext",
	pageType: "watch",
	siteKey: "hide-next-button"
});

/** Hide next button: same bar story. */
export const hideNextButton: DemoScenario = {
	...clip,
	featureId: "hideNextButton",
	// The helper owns the phases, so one caption spans the whole clip.
	run: async (page) => {
		await showCaption(page, "Next button disappears from the control bar");
		await clip.run(page);
		await hideCaption(page);
	}
};
