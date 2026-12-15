import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { hideFeatureVideo } from "./hideVideoHelpers";

const clip = hideFeatureVideo({
	caption: "Hide video duration",
	configKey: "hideVideoDuration.enabled",
	featureId: "hideVideoDuration",
	id: "hideDuration",
	pageType: "home",
	siteKey: "hide-video-duration"
});

/** Hide video duration: badges sit on the home thumbnails, then vanish. */
export const hideVideoDuration: DemoScenario = {
	...clip,
	featureId: "hideVideoDuration",
	// The helper owns the phases, so one caption spans the whole clip.
	run: async (page) => {
		await showCaption(page, "Video duration disappears from the home feed");
		await clip.run(page);
		await hideCaption(page);
	}
};
