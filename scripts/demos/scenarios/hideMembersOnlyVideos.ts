import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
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
	// The helper owns the phases, so one caption spans the whole clip.
	run: async (page) => {
		await showCaption(page, "Member-only videos disappear from the home feed");
		await clip.run(page);
		await hideCaption(page);
	}
};
