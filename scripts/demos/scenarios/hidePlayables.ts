import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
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
	// The helper owns the phases, so one caption spans the whole clip.
	run: async (page) => {
		await showCaption(page, "The playables shelf disappears from the home feed");
		await clip.run(page);
		await hideCaption(page);
	}
};
