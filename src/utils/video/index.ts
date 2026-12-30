import type { Nullable } from "@/src/types";
export const THUMBNAIL_OVERLAY_SELECTORS = [
	"ytd-thumbnail-overlay-resume-playback-renderer",
	"ytw-thumbnail-overlay-resume-playback-renderer"
] as const;

/** Where YouTube draws a thumbnail's watch progress, across its renderer generations. Shared with the specs. */
export const THUMBNAIL_PROGRESS_BAR_SELECTORS = [
	".ytd-thumbnail-overlay-resume-playback-renderer #progress",
	".ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment",
	".ytwThumbnailOverlayResumePlaybackRendererThumbnailOverlayResumePlaybackProgress"
] as const;

export function getThumbnailOverlay(videoElement: Element): Nullable<Element> {
	for (const selector of THUMBNAIL_OVERLAY_SELECTORS) {
		const overlay = videoElement.querySelector(selector);
		if (overlay) {
			return overlay;
		}
	}
	return null;
}

export function getWatchedPercentage(videoElement: Element): number {
	for (const selector of THUMBNAIL_PROGRESS_BAR_SELECTORS) {
		const progressBar = videoElement.querySelector<HTMLElement>(selector);
		if (progressBar) {
			return parseFloat(progressBar.style.width) || 0;
		}
	}
	return 0;
}
