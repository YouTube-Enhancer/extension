import type { YouTubePlayerDiv } from "@/src/types";

import {
	formatScreenshotTimestamp,
	type ScreenshotFilenameContext,
	type ScreenshotTimestampFormat,
	type ScreenshotTimestampSeparator
} from "@/src/utils/format/filenameTemplate";

type ScreenshotWindow = typeof window & {
	ytInitialPlayerResponse?: {
		playerOverlays?: {
			playerOverlayRenderer?: {
				decoratedPlayerBarRenderer?: {
					playerBarRenderer?: {
						multiMarkersPlayerBarRenderer?: {
							markerMap?: Array<{
								value?: {
									chaptersRenderer?: {
										chapters?: Array<{
											chapterRenderer?: {
												timeRangeStartMillis?: number;
												title?: { runs?: Array<{ text?: string }> };
											};
										}>;
									};
								};
							}>;
						};
					};
				};
			};
		};
		videoDetails?: {
			channel?: string;
			channelId?: string;
			title?: string;
			videoId?: string;
		};
	};
};

export async function buildScreenshotFilenameContext(
	videoElement: HTMLVideoElement,
	staticContext: Pick<ScreenshotFilenameContext, "date" | "extension" | "resolution" | "videoId">,
	timestampFormat: ScreenshotTimestampFormat = "auto",
	timestampSeparator: ScreenshotTimestampSeparator = "auto"
): Promise<ScreenshotFilenameContext> {
	const playerResponseData = getPlayerResponseData();
	const player = document.querySelector<YouTubePlayerDiv>("#movie_player");
	let channelName = playerResponseData?.videoDetails?.channel ?? "";
	let videoTitle = "";
	if (player) {
		/**
		 * The live player response reflects the video actually playing and updates on SPA navigation,
		 * unlike ytInitialPlayerResponse, which is only set for the first video loaded on the page, so
		 * it is the preferred source for the title.
		 */
		try {
			const liveResponse = player.getPlayerResponse?.() as
				| undefined
				| { videoDetails?: { title?: string } };
			videoTitle = liveResponse?.videoDetails?.title ?? "";
		} catch {
			// Title is best-effort; the fallbacks below cover a missing or throwing player
		}
		if (!channelName || !videoTitle) {
			try {
				const videoData = await player.getVideoData();
				if (!channelName && videoData.author) channelName = videoData.author;
				// The same live state under a different API: fills a title the response call did not return
				if (!videoTitle && videoData.title) videoTitle = videoData.title;
			} catch {
				// Channel name and title are best-effort; fall back when unavailable
			}
		}
	}
	// The page-load response comes last: it can lag behind an SPA navigation, so it only fills a gap
	if (!videoTitle) videoTitle = playerResponseData?.videoDetails?.title ?? "";
	return {
		channelId: extractChannelId(playerResponseData),
		channelName,
		chapterName: extractChapterName(playerResponseData, videoElement.currentTime),
		...staticContext,
		videoTimestamp: formatScreenshotTimestamp(
			videoElement.currentTime,
			timestampFormat,
			timestampSeparator
		),
		videoTitle
	};
}

function extractChannelId(data: ScreenshotWindow["ytInitialPlayerResponse"] | undefined): string {
	const channelId = data?.videoDetails?.channelId;
	if (channelId) return channelId;
	const ownerLink = document.querySelector<HTMLAnchorElement>("a[href*='/channel/']");
	const hrefChannelId = ownerLink?.href.match(/\/channel\/([\w-]+)/)?.[1];
	return hrefChannelId ?? "";
}

function extractChapterName(
	data: ScreenshotWindow["ytInitialPlayerResponse"] | undefined,
	currentTimeSeconds: number
): string {
	// Prefer the chapter title the player actually shows (honors SponsorBlock overrides)
	const chapterName = extractChapterNameFromDom();
	if (chapterName) return chapterName;
	return extractChapterNameFromPlayerResponse(data, currentTimeSeconds);
}

function extractChapterNameFromDom(): string {
	const elements = Array.from(
		document.querySelectorAll<HTMLElement>(".ytp-chapter-title .ytp-chapter-title-content")
	);
	for (const element of elements) {
		// Skip the hidden aria-live duplicate that YouTube keeps in the DOM
		if (element.offsetParent === null || getComputedStyle(element).display === "none") continue;
		const title = element.textContent?.trim() ?? "";
		if (title) return title;
	}
	return "";
}

function extractChapterNameFromPlayerResponse(
	data: ScreenshotWindow["ytInitialPlayerResponse"] | undefined,
	currentTimeSeconds: number
): string {
	const chapters =
		data?.playerOverlays?.playerOverlayRenderer?.decoratedPlayerBarRenderer?.playerBarRenderer?.multiMarkersPlayerBarRenderer?.markerMap
			?.flatMap((marker) => marker?.value?.chaptersRenderer?.chapters ?? [])
			.map((chapter) => chapter?.chapterRenderer)
			.filter((chapter): chapter is NonNullable<typeof chapter> => Boolean(chapter));
	if (!chapters || chapters.length === 0) return "";
	const currentMillis = currentTimeSeconds * 1000;
	const currentChapter = [...chapters]
		.reverse()
		.find((chapter) => (chapter.timeRangeStartMillis ?? Number.POSITIVE_INFINITY) <= currentMillis);
	if (!currentChapter) return "";
	return currentChapter.title?.runs?.map((run) => run?.text ?? "").join("") ?? "";
}

function getPlayerResponseData(): ScreenshotWindow["ytInitialPlayerResponse"] | undefined {
	return (window as ScreenshotWindow).ytInitialPlayerResponse;
}
