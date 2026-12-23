import type { DemoScenario } from "../types";

import { captioned } from "./captionedHelpers";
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
	run: captioned(clip, "Official artist videos disappear from the home feed")
};
