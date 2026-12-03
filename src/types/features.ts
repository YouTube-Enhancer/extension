import type { YouTubePlayer } from "youtube-player/dist/types";

import type { Brand, Nullable } from "./utility";

export type VideoDetails = {
	duration: number;
	progress: number;
	videoId: Nullable<string>;
};
export type VideoId = Brand<string, "videoId">;
export type YouTubeNavigateStart = {
	pageType: string;
	url: string;
};
export type YouTubePlayerDiv = HTMLDivElement & YouTubePlayer;
export type YtActionEvent = CustomEvent<{
	actionName: string;
}>;
