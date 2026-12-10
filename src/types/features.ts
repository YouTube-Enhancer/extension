import type { YouTubePlayer } from "youtube-player/dist/types";

import type { Brand, Nullable } from "./utility";

export type VideoDetails = {
	duration: number;
	progress: number;
	videoId: Nullable<string>;
};
export type VideoId = Brand<string, "videoId">;
/**
 * Payload of `yt-navigate-start`. YouTube does not guarantee it on every navigation build, so both
 * fields are optional and readers fall back to the URL.
 */
export type YouTubeNavigateStart = {
	pageType?: string;
	url: string;
};
export type YouTubePlayerDiv = HTMLDivElement & YouTubePlayer;
export type YtActionEvent = CustomEvent<{
	actionName: string;
}>;
