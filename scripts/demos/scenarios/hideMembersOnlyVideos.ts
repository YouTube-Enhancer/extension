import type { DemoScenario } from "../types";

import { captioned } from "./captionedHelpers";
import { hideWhenPresentOnHome } from "./feedScanHelpers";

const clip = hideWhenPresentOnHome({
	caption: "Hide member-only videos",
	configKey: "hideMembersOnlyVideos.enabled",
	featureKey: "hideMembersOnlyVideos",
	id: "hideMembersOnlyVideos",
	setupScreens: 10,
	siteKey: "hide-member-only-videos"
});

/** Hide member-only videos: lock-badged rows on the home feed. */
export const hideMembersOnlyVideos: DemoScenario = {
	...clip,
	featureId: "hideMembersOnlyVideos",
	run: captioned(clip, "Member-only videos disappear from the home feed")
};
