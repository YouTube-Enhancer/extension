import type { YouTubePlayerDiv } from "@/src/types";

import eventManager from "@/src/events/EventManager";

export const setupAutoScroll = (playerContainer: YouTubePlayerDiv, video: HTMLVideoElement) => {
	if (
		!("getProgressState" in playerContainer) ||
		("getProgressState" in playerContainer &&
			typeof playerContainer.getProgressState !== "function")
	)
		return;
	let hasTriggered = false;
	let wasNearEnd = false;
	// Duration seen at the near-end sample. A freshly bound listener can catch the outgoing short's
	// near-end progress from a reused container before the incoming short's own state lands; requiring
	// the restart sample to report the same duration keeps that cross-short bleed from counting as a
	// loop of the incoming short (which showed up as the incoming short being skipped instantly).
	let nearEndDuration = 0;
	const shortTimeUpdate = () => {
		// A binding whose video/container YouTube has replaced is stale; never act on its progress.
		if (!video.isConnected || document.querySelector("#shorts-player") !== playerContainer) return;
		const progressState = playerContainer.getProgressState();
		const { current: currentTime, duration } = progressState;
		if (hasTriggered) {
			if (currentTime < 0.3) {
				// Video has restarted (300ms threshold)
				hasTriggered = false;
				wasNearEnd = false;
				nearEndDuration = 0;
			}
			return;
		}
		if (duration > 0 && currentTime >= duration * 0.99) {
			wasNearEnd = true;
			nearEndDuration = duration;
		}
		if (wasNearEnd && currentTime < 0.3) {
			if (duration !== nearEndDuration) {
				// Near-end and restart samples disagree on duration: they came from different shorts
				// during a player swap, not from this short looping.
				wasNearEnd = false;
				nearEndDuration = 0;
				return;
			}
			hasTriggered = true;
			wasNearEnd = false;
			nearEndDuration = 0;
			const nextButton = document.querySelector<HTMLDivElement>(
				"#navigation-button-down > ytd-button-renderer > yt-button-shape > button"
			);
			if (!nextButton) return;
			// Click the next button
			nextButton.click();
		}
	};
	eventManager.addEventListener(video, "timeupdate", shortTimeUpdate, "shortsAutoScroll");
};
