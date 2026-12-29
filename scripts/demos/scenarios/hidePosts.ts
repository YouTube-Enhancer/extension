import type { DemoScenario } from "../types";

import { captioned } from "./captionedHelpers";
import { hideWhenPresentOnHome } from "./feedScanHelpers";

const clip = hideWhenPresentOnHome({
	caption: "Hide posts",
	configKey: "hidePosts.enabled",
	featureKey: "hidePosts",
	id: "hidePosts",
	setupScreens: 15,
	siteKey: "hide-posts"
});

/**
 * Hide posts: community posts interleave into the home feed as a rich
 * section. The demo's designated page is the home feed; the declared
 * `communityPostShelf` capability verifies a posts shelf on it and stages
 * the scroll position (same page), and the shared feed-scan `run` scrolls
 * back to it, proves it on camera, then enables. The helper's own `setup`
 * scan is superseded by the capability check and never runs.
 */
export const hidePosts: DemoScenario = {
	capabilities: ["communityPostShelf"],
	caption: "Hide posts",
	designatedPageType: "home",
	featureId: "hidePosts",
	id: "hidePosts",
	pageType: "home",
	run: captioned(clip, "Community post shelf disappears from the feed"),
	siteKey: "hide-posts"
};
