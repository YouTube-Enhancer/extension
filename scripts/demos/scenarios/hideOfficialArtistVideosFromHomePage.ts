import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { hideWhenPresentOnHome } from "./feedScanHelpers";

const clip = hideWhenPresentOnHome({
	caption: "Hide official artist videos",
	configKey: "hideOfficialArtistVideosFromHomePage.enabled",
	featureKey: "hideOfficialArtistVideosFromHomePage",
	id: "hideOfficialArtistVideos",
	setupScreens: 10,
	siteKey: "hide-official-artist-videos"
});

/** Hide official artist videos: artist-badged cards on the home feed. */
export const hideOfficialArtistVideosFromHomePage: DemoScenario = {
	...clip,
	featureId: "hideOfficialArtistVideosFromHomePage",
	// The helper owns the phases, so one caption spans the whole clip.
	run: async (page) => {
		await showCaption(page, "Official artist videos disappear from the home feed");
		await clip.run(page);
		await hideCaption(page);
	}
};
