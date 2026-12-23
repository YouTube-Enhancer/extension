import type { DemoScenario } from "../types";

import { captioned } from "./captionedHelpers";
import { hideWhenPresentOnHome } from "./feedScanHelpers";

const clip = hideWhenPresentOnHome({
	caption: "Hide playables",
	configKey: "hidePlayables.enabled",
	featureKey: "hidePlayables",
	id: "hidePlayables",
	setupScreens: 8,
	siteKey: "hide-playables"
});

/** Hide playables: the games shelf on the home feed. */
export const hidePlayables: DemoScenario = {
	...clip,
	featureId: "hidePlayables",
	run: captioned(clip, "The playables shelf disappears from the home feed")
};
