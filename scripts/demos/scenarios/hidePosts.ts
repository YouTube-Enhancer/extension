import type { DemoScenario } from "../types";

import { captioned } from "./captionedHelpers";
import { hideWhenPresentOnHome } from "./feedScanHelpers";

const clip = hideWhenPresentOnHome({
	caption: "Hide posts",
	configKey: "hidePosts.enabled",
	featureKey: "hidePosts",
	id: "hidePosts",
	setupScreens: 30,
	siteKey: "hide-posts"
});

/**
 * Hide posts: community posts interleave into the home feed, so the
 * patient scan runs in setup (outside the clip) and the clip jumps back
 * to the staged shelf, proves it on camera, then enables. A feed that
 * never carries a post fails by name in setup.
 */
export const hidePosts: DemoScenario = {
	...clip,
	featureId: "hidePosts",
	run: captioned(clip, "Community post shelf disappears from the feed")
};
