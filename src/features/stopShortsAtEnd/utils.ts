import type { YouTubePlayerDiv } from "@/src/types";

import eventManager from "@/src/events/EventManager";

export const setupStopAtEnd = (playerContainer: YouTubePlayerDiv, video: HTMLVideoElement) => {
	let stopped = false;
	// Duration seen at the near-end sample, kept so a restart sample only counts as this Short looping
	// when it reports the same duration. A player swap can surface the outgoing Short's near-end progress
	// on a reused container; without the match, that end would be charged to the incoming Short.
	let nearEndDuration = 0;
	const stopAtEnd = (duration: number) => {
		stopped = true;
		// Pause before seeking: YouTube reasserts loop=true on the Shorts video, so no ended event ever
		// fires. Pausing the element and seeking to the last frame holds that frame until the user acts.
		video.pause();
		video.currentTime = Math.max(0, duration - 0.05);
	};
	const onTimeUpdate = () => {
		// A binding whose video/container YouTube has replaced is stale; never act on its progress.
		if (!video.isConnected || document.querySelector("#shorts-player") !== playerContainer) return;
		// Same progress source shortsAutoScroll uses, so both features judge the same playthrough;
		// fall back to the element when the player has not exposed it.
		const progress =
			typeof playerContainer.getProgressState === "function"
				? playerContainer.getProgressState()
				: { current: video.currentTime, duration: video.duration };
		const { current, duration } = progress;
		if (!duration || !Number.isFinite(duration)) return;
		if (stopped) {
			// The seek in stopAtEnd re-triggers timeupdate while paused at the end; only a scrub away
			// from the end re-arms the stop for this playthrough.
			if (current < duration - 0.5) {
				stopped = false;
				nearEndDuration = 0;
			}
			return;
		}
		// The threshold is the earlier of the two bounds so a timeupdate cadence step near the end
		// cannot jump past it and let the loop restart unseen.
		if (current >= Math.min(duration - 0.25, duration * 0.99)) {
			nearEndDuration = duration;
			stopAtEnd(duration);
		} else if (nearEndDuration !== 0 && duration === nearEndDuration && current < 0.3) {
			// Backstop for a crossing the cadence step skipped over: a near-end sample followed by a
			// restart of the same Short means it looped.
			stopAtEnd(duration);
		}
	};
	const onPlay = () => {
		// The user pressed play after a stop; the next end crossing or restart stops again.
		stopped = false;
		nearEndDuration = 0;
	};
	eventManager.addEventListener(video, "play", onPlay, "stopShortsAtEnd");
	eventManager.addEventListener(video, "timeupdate", onTimeUpdate, "stopShortsAtEnd");
};
