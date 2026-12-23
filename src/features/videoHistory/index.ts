import type {
	VideoHistoryEntry,
	VideoHistoryResumeType,
	VideoHistoryStorage
} from "@/src/features/videoHistory/types";
import type { Author, Brand, Nullable, VideoId, YouTubePlayerDiv } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import {
	canSeekToSavedTimestamp,
	requestStoredVideoEntry,
	setVideoHistory
} from "@/src/features/videoHistory/utils";
import { getConfigOr } from "@/src/ui/configProvider";
import { delay } from "@/src/utils/async";
import { createStyledElement } from "@/src/utils/dom/elements";
import { whenReady } from "@/src/utils/dom/readiness";
import { createTooltip } from "@/src/utils/dom/tooltip";
import { round } from "@/src/utils/math";
import { getCurrentVideoId, isWatchPage } from "@/src/utils/url";

import { OFFICIAL_ARTIST_BADGE_SELECTOR } from "./constants";
import { metadata } from "./index.metadata";

let animationFrameId: Nullable<number> = null;
let start: Nullable<number> = null;
let currentVideoId: Nullable<string> = null;
let lastSave = 0;
let lastSavedTimestamp = 0;
let hasMarkedWatched = false;
/** Bumped by every run at entry; a run whose token no longer matches has yielded the page to a newer run. */
let runGeneration = 0;
let closeTooltipUpdate: Nullable<() => void> = null;
const artistChannelCache = new Map<string, boolean>();
const progressBarId = "resume-prompt-progress-bar";
const closeButtonId = "resume-prompt-close-button";
const resumeButtonId = "resume-prompt-button";
const promptId = "resume-prompt";
const progressBarDuration = 15;
const SAVE_INTERVAL = 1000;
const END_TOLERANCE = 0.75;
function createAuthor(author: string): Author {
	if (!author) throw new Error("Invalid author");
	return author as Author;
}
function createResumePrompt(
	videoHistoryEntry: VideoHistoryEntry,
	playerContainer: YouTubePlayerDiv
) {
	const prompt = createStyledElement({
		elementId: promptId,
		elementType: "div",
		styles: {
			backgroundColor: "rgba(28, 28, 28, 0.9)",
			borderRadius: "5px",
			boxShadow: "0px 0px 10px rgba(0, 0, 0, 0.2)",
			left: "50%",
			position: "absolute",
			top: "50%",
			transform: "translate(-50%, -50%)",
			transition: "all 0.5s ease-in-out",
			zIndex: "25000"
		}
	});
	const progressBar = createStyledElement({
		elementId: progressBarId,
		elementType: "div",
		styles: {
			backgroundColor: "#ff0000",
			borderBottomLeftRadius: "5px",
			borderBottomRightRadius: "5px",
			bottom: "0",
			height: "5px",
			left: "0",
			position: "absolute",
			transition: "all 0.5s ease-in-out",
			width: "100%",
			zIndex: "1000"
		}
	});
	const closeButton = createStyledElement({
		elementId: closeButtonId,
		elementType: "button",
		styles: {
			backgroundColor: "transparent",
			border: "0",
			color: "#fff",
			cursor: "pointer",
			fontSize: "16px",
			lineHeight: "1px",
			padding: "5px",
			position: "absolute",
			right: "0px",
			top: "0px"
		}
	});
	closeButton.textContent = "ₓ";
	const resumeButton = createStyledElement({
		elementId: resumeButtonId,
		elementType: "button",
		styles: {
			backgroundColor: "rgb(15, 15, 15)",
			border: "transparent",
			borderRadius: "5px",
			boxShadow: "0px 0px 5px rgba(0, 0, 0, 0.2)",
			color: "white",
			cursor: "pointer",
			padding: "10px 12px",
			textAlign: "center",
			transition: "all 0.5s ease-in-out",
			verticalAlign: "middle"
		}
	});
	resumeButton.textContent = window.i18nextInstance.t(
		(translations) => translations.pages.content.features.videoHistory.extras.resumeButton
	);
	function startCountdown() {
		if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
		prompt.style.display = "block";
		start = null;
		function updateResumeProgress(timestamp: number) {
			if (!start) start = timestamp;
			if (prompt.style.display === "none") return;
			const elapsed = timestamp - start;
			const progress = Math.min(elapsed / (progressBarDuration * 1000), 1);
			progressBar.style.width = `${round((1 - progress) * 100, 2)}%`;
			if (progress < 1) animationFrameId = requestAnimationFrame(updateResumeProgress);
			else hidePrompt();
		}

		animationFrameId = requestAnimationFrame(updateResumeProgress);
	}
	function hidePrompt() {
		if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
		animationFrameId = null;
		start = null;
		lastSave = 0;
		lastSavedTimestamp = 0;
		hasMarkedWatched = false;
		prompt.style.display = "none";
	}
	function resumeButtonClickListener() {
		hidePrompt();
		try {
			void playerContainer.playVideo?.();
			void playerContainer.seekTo(videoHistoryEntry.timestamp, true);
		} catch {}
	}
	const fragment = document.createDocumentFragment();
	if (!document.getElementById(progressBarId)) fragment.appendChild(progressBar);
	if (!document.getElementById(closeButtonId)) fragment.appendChild(closeButton);
	fragment.appendChild(resumeButton);
	prompt.appendChild(fragment);
	const { listener: tooltipListener, update: tooltipUpdate } = createTooltip({
		element: closeButton,
		featureName: "videoHistory",
		id: "yte-feature-videoHistory-tooltip"
	});
	closeTooltipUpdate = tooltipUpdate;
	closeButton.dataset.title = window.i18nextInstance.t(
		(translations) => translations.pages.content.features.videoHistory.extras.resumePromptClose
	);
	eventManager.removeEventListener(closeButton, "mouseover", "videoHistory");
	eventManager.addEventListener(closeButton, "mouseover", tooltipListener, "videoHistory");
	const closeListener = () => hidePrompt();
	eventManager.removeEventListener(resumeButton, "click", "videoHistory");
	eventManager.addEventListener(resumeButton, "click", resumeButtonClickListener, "videoHistory");
	eventManager.removeEventListener(closeButton, "click", "videoHistory");
	eventManager.addEventListener(closeButton, "click", closeListener, "videoHistory");
	startCountdown();
	if (!document.getElementById(promptId)) {
		playerContainer.appendChild(prompt);
	}
}
function createVideoId(id: string): VideoId {
	if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) {
		throw new Error(`Invalid YouTube videoId: "${id}"`);
	}
	return id as VideoId;
}
export default createFeature({
	...metadata,
	migrateFromLocalStorage: () => {
		const raw = localStorage.getItem("videoHistory");
		if (!raw) return undefined;
		return {
			storage: JSON.parse(raw) as VideoHistoryStorage
		};
	},
	onDisable: () => {
		eventManager.removeEventListeners("videoHistory");
		document.getElementById(promptId)?.remove();
		resetState();
	},
	onEnable: ({ resumeType }) => {
		queueVideoChange(resumeType);
	},
	onInit: () => {
		if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
		animationFrameId = null;
		start = null;
		lastSave = 0;
		eventManager.removeEventListeners("videoHistory");
		document.getElementById(promptId)?.remove();
		resetState();
	},
	onLanguageChange: () => {
		const resumeButton = document.getElementById(resumeButtonId);
		if (resumeButton) {
			resumeButton.textContent = window.i18nextInstance.t(
				(translations) => translations.pages.content.features.videoHistory.extras.resumeButton
			);
		}
		const closeButton = document.getElementById(closeButtonId);
		if (closeButton) {
			closeButton.dataset.title = window.i18nextInstance.t(
				(translations) => translations.pages.content.features.videoHistory.extras.resumePromptClose
			);
			closeTooltipUpdate?.();
		}
	},
	/**
	 * onNavigate receives the navigation signature, such as "watch:VIDEO_ID", rather than a "start" or "finish" event
	 * type, and the registry runs it once per navigation. Both halves therefore happen here: the prompt of the video
	 * being left is dropped, then the video being entered is picked up.
	 */
	onNavigate: ({ resumeType }) => {
		document.getElementById(promptId)?.remove();
		queueVideoChange(resumeType);
	},
	persistState: true,
	state: {
		storage: {}
	}
});
async function handleVideoChange(resumeType: VideoHistoryResumeType) {
	// Claim the page on entry: a run whose token no longer matches at a check below was superseded by a
	// newer run, which owns the shared save state and the listeners.
	const gen = ++runGeneration;
	// At start-up the player is not always in the document yet, and nothing runs this again until the next
	// navigation, so it is waited for rather than looked up once.
	const playerContainer = await whenReady("pagePlayer", { timeout: 15000 });
	if (!playerContainer) return;
	// The video element and video data wait are independent once the player container exists, so run
	// them in parallel to avoid adding the video element wait to the critical path. The readiness
	// seam waits for the loaded player on the original 15 s budget (a loaded player implies the
	// media element), then the element is queried from the resolved root — presence-gated like the
	// old wait, so an element that arrived but never reported loaded still counts.
	const [playerVideoData, videoElement] = await Promise.all([
		waitForPlayerVideoData(playerContainer),
		whenReady("pagePlayerReady", { timeout: 15000 }).then(() =>
			playerContainer.querySelector<HTMLVideoElement>("video.video-stream.html5-main-video")
		)
	]);
	// Live and id-less runs own nothing: drop the previous video's listeners and shared save state so they
	// cannot shadow the next real save, and clear currentVideoId so a later run for that video is not
	// declined by the same-video check below against listeners that no longer exist.
	if (playerVideoData.isLive) {
		currentVideoId = null;
		resetState();
		return;
	}
	const { author: rawAuthor } = playerVideoData;
	if (!playerVideoData.video_id) {
		currentVideoId = null;
		resetState();
		return;
	}
	const videoId = createVideoId(playerVideoData.video_id);
	if (currentVideoId === videoId) return;
	// A newer run started while this one was waiting, so it owns what comes next; taking the state over
	// here would leave currentVideoId naming a video that has no listeners behind it.
	if (gen !== runGeneration) return;
	currentVideoId = videoId;
	resetState();
	// Leaving a Mix for a plain watch page has YouTube rebuild the player, and the new video element lands a moment
	// after the player already reports the new video, so it is waited for rather than looked up once.
	if (!videoElement || currentVideoId !== videoId) return;
	const author = createAuthor(rawAuthor ?? "");
	const [isArtist, duration] = await Promise.all([
		isOfficialArtist(videoId, author, { current: currentVideoId }),
		playerContainer.getDuration()
	]);
	if (isArtist) return;
	const video_history_entry = await requestStoredVideoEntry(videoId);
	// The author/entry awaits gave newer runs the chance to act. One that took the page elsewhere or
	// cleaned up owns the shared save state now, so this run must not touch it or attach listeners; a
	// same-video re-entry deferred to this run at the check above and does not supersede it.
	if (gen !== runGeneration && currentVideoId !== videoId) return;
	if (
		video_history_entry &&
		video_history_entry.status === "watching" &&
		video_history_entry.timestamp > 0
	) {
		({ timestamp: lastSavedTimestamp } = video_history_entry);
		// pauseUntilClick holds playback until a user click (probed: the autoplay is paused about
		// a second after load), so prompt mode's "may I interrupt playback with a jump?" question
		// has no live playback to interrupt. Land at the saved position immediately instead: the
		// videoHistory promise ("take the user to the place they were") is fulfilled on load, and
		// pauseUntilClick's play click is the resume, which starts from the restored position.
		// Without this, prompt mode over a held video withholds the position until Resume and
		// drops it entirely when the 15s countdown hides the prompt, so a click on the play
		// button starts from 0 and the history looks ignored. Cross-feature config read is the
		// documented seam for this (AGENTS.md, Config Delivery), not feature internals.
		const { enabled: playbackHeld } = getConfigOr("pauseUntilClick", { enabled: false });
		if (resumeType === "automatic" || playbackHeld) {
			// A saved timestamp at or past the duration cannot be seeked to; the visit still gets
			// tracked below, so only the seek is skipped (the save listeners must always attach).
			if (canSeekToSavedTimestamp(video_history_entry.timestamp, duration)) {
				try {
					void playerContainer.seekTo(video_history_entry.timestamp, true);
				} catch {}
			}
		} else createResumePrompt(video_history_entry, playerContainer);
	} else if (video_history_entry && video_history_entry.status === "watched") {
		hasMarkedWatched = true;
	}
	const videoPlayerTimeUpdateListener = async () => {
		if (gen !== runGeneration && currentVideoId !== videoId) return;
		const now = Date.now();
		if (now - lastSave < SAVE_INTERVAL) return;
		const currentTime = await playerContainer.getCurrentTime();
		// Re-checked after the await: a newer run may have taken the page over while this one was in flight.
		if (gen !== runGeneration && currentVideoId !== videoId) return;
		if (currentTime < 1) return;
		if (Math.abs(currentTime - lastSavedTimestamp) < 1) return;
		lastSave = now;
		lastSavedTimestamp = currentTime;
		const isWatched = duration - currentTime < END_TOLERANCE;
		if (isWatched && hasMarkedWatched) return;
		if (isWatched) hasMarkedWatched = true;
		setVideoHistory(
			videoId,
			currentTime,
			isWatched ? "watched" : "watching",
			registry.getStateAPI("videoHistory")
		);
	};
	eventManager.addEventListener(
		videoElement,
		"timeupdate",
		() => void videoPlayerTimeUpdateListener(),
		"videoHistory"
	);
	eventManager.addEventListener(
		videoElement,
		"pause",
		() => void videoPlayerTimeUpdateListener(),
		"videoHistory"
	);
	eventManager.addEventListener(
		videoElement,
		"ended",
		() => void videoPlayerTimeUpdateListener(),
		"videoHistory"
	);
}
function isLikelyArtistChannel(author: string): boolean {
	return author.endsWith(" - Topic");
}
async function isOfficialArtist(
	videoId: Brand<string, "videoId">,
	author: Brand<string, "author">,
	currentVideoIdRef: { current: Nullable<string> }
) {
	if (artistChannelCache.size > 500) artistChannelCache.clear();
	if (artistChannelCache.has(author)) return artistChannelCache.get(author)!;

	if (isLikelyArtistChannel(author)) {
		artistChannelCache.set(author, true);
		return true;
	}
	// On a fresh page the owner row renders after the player, and right after an in-page navigation it still names the
	// previous video's channel, whose badge would be taken for this one's. The badge is only read once the row names
	// the channel the player reports; a row that never does leaves the video tracked, the lesser error.
	const ownerRowNamesChannel = await waitForOwnerRow(author, 3000);
	const isOfficialArtistChannel =
		ownerRowNamesChannel && document.querySelector(OFFICIAL_ARTIST_BADGE_SELECTOR) !== null;
	if (currentVideoIdRef.current !== videoId) return false;
	artistChannelCache.set(author, isOfficialArtistChannel);
	return isOfficialArtistChannel;
}
/**
 * handleVideoChange waits up to 15s for the player, which freezes every config
 * write behind this feature's reconcile on pages that have no player. Run it as
 * a player-manager retry task instead: the wait happens in the background and
 * expires harmlessly when the player never appears.
 */
function queueVideoChange(resumeType: VideoHistoryResumeType): void {
	const task = async () => {
		if (!document.querySelector("div#movie_player")) return false;
		try {
			await handleVideoChange(resumeType);
		} catch (error) {
			console.warn("videoHistory: handleVideoChange failed", error);
		}
		return true;
	};
	void registry.playerRetry("videoHistory", [task], ["video-change"], {
		waitForLoaded: true
	});
}

function resetState() {
	if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
	animationFrameId = null;
	start = null;
	lastSave = 0;
	lastSavedTimestamp = 0;
	hasMarkedWatched = false;
	eventManager.removeEventListeners("videoHistory");
}
/** Resolves true once the owner row's channel name is `author`, or false after `timeout`. */
async function waitForOwnerRow(author: string, timeout: number): Promise<boolean> {
	const start = Date.now();
	while (Date.now() - start < timeout) {
		const channelName =
			document
				.querySelector("#owner #upload-info #channel-name")
				?.textContent?.replace(/\s+/g, " ")
				.trim() ?? "";
		if (author && channelName.includes(author)) return true;
		await delay(100);
	}
	return false;
}
/** Resolves with the player's video data once it is the video the URL names and no ad is showing, or after `timeout`. */
async function waitForPlayerVideoData(playerContainer: YouTubePlayerDiv, timeout = 60000) {
	const start = Date.now();
	for (;;) {
		const data = await playerContainer.getVideoData();
		const urlVideoId = isWatchPage() ? getCurrentVideoId() : null;
		const holdsPageVideo = !!data.video_id && (!urlVideoId || data.video_id === urlVideoId);
		if (
			(holdsPageVideo && !playerContainer.classList.contains("ad-showing")) ||
			Date.now() - start >= timeout
		)
			return data;
		await delay(200);
	}
}
