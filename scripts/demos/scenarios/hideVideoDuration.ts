import type { DemoScenario } from "../types";

import { captioned } from "./captionedHelpers";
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
	run: captioned(clip, "Video duration disappears from the home feed")
};
