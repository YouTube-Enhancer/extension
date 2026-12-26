import type { DemoScenario } from "../types";

import { captioned } from "./captionedHelpers";
import { hideWhenPresentOnHome } from "./feedScanHelpers";

const clip = hideWhenPresentOnHome({
	caption: "Hide playlists from the home page",
	configKey: "hidePlaylistRecommendationsFromHomePage.enabled",
	featureKey: "hidePlaylistRecommendationsFromHomePage",
	id: "hidePlaylistsFromHomePage",
	setupScreens: 30,
	siteKey: "hide-playlists-from-the-home-page"
});

/** Hide playlists from the home page: playlist tiles on the home feed, scanned for in setup. */
export const hidePlaylistsFromHomePage: DemoScenario = {
	...clip,
	featureId: "hidePlaylistRecommendationsFromHomePage",
	run: captioned(clip, "Playlist tiles disappear from the home feed")
};
