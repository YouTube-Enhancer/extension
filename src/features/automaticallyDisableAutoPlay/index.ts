import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { subscribeToDomMutations } from "@/src/utils/dom/observers/domMutationBus";
import { isWatchPage } from "@/src/utils/url";

import { metadata } from "./index.metadata";
import { isStreamEndCrossing } from "./utils";

/** The autoplay state before the first override, restored when the feature is switched off. */
let previousAutoPlayState: Nullable<boolean> = null;
/** The enable task's override is done for this enable episode. The navigate task ignores this flag and re-checks every video. */
let hasOverriddenDefault = false;
/**
 * How many times the toggle has been clicked for the current video. Spacing between attempts is owned by
 * playerRetry (minIntervalBetweenAttempts); this budget only decides when to stop clicking this video.
 * It resets on every navigation, so a dropped click on one video never carries over to the next.
 */
let toggleClickAttempts = 0;
const MAX_TOGGLE_CLICK_ATTEMPTS = 3;
const TOGGLE_CLICK_INTERVAL = 1000;
/**
 * YouTube re-initializes the toggle from the account setting shortly after a navigation, which can undo an override
 * that had already taken. "Off" therefore has to hold for this many reads, 300 ms apart, before the work counts as
 * done.
 */
let stableOffReads = 0;
const STABLE_OFF_READS = 6;
/**
 * A real click on the toggle is the user's choice and ends the override for the current video. Without this flag
 * the stability check would treat the user's click like a YouTube reset and switch autoplay off again. The flag
 * resets on every navigation, so a click on one video cannot disable the feature for later videos.
 */
let userChoseAutoPlay = false;
let watchedToggle: Nullable<{ element: HTMLButtonElement; handler: (event: MouseEvent) => void }> =
	null;

/**
 * Stream-end guard state. YouTube's live-end advance ignores the autoplay toggle this feature
 * forces off (the #1552 report), so when a live player's broadcast ends the guard holds the last
 * frame paused instead of letting the up-next advance fire. The toggle above and this guard are
 * the same user intent ("do not roll into the next video") through two different mechanisms.
 */
let streamGuardEnabled = true;
let boundVideo: Nullable<HTMLVideoElement> = null;
let boundContainer: Nullable<YouTubePlayerDiv> = null;
let unsubscribePlayerBus: Nullable<() => void> = null;
let stoppedAtStreamEnd = false;
let liveFlagCache: Nullable<{ at: number; isLive: boolean }> = null;
let liveFlagInFlight = false;
const LIVE_FLAG_CACHE_MS = 1000;

/**
 * YouTube can replace the player around a navigation, so binding only at the navigate event risks
 * attaching to the outgoing player. Re-arm whenever a new #movie_player shows up; the bind itself
 * skips a video already bound.
 */
function armStreamGuardBus() {
	unsubscribePlayerBus?.();
	unsubscribePlayerBus = subscribeToDomMutations("#movie_player", () => {
		if (streamGuardEnabled) bindStreamGuard();
	});
}
function bindStreamGuard() {
	const container = document.querySelector<YouTubePlayerDiv>("#movie_player");
	if (!container) return;
	const video = container.querySelector<HTMLVideoElement>("video");
	if (!video || (video === boundVideo && container === boundContainer)) return;
	// A replaced player keeps the outgoing video mounted briefly; drop its listeners before binding
	// the incoming one so a stale closure cannot stop the wrong stream.
	eventManager.removeEventListeners(metadata.id);
	boundVideo = video;
	boundContainer = container;
	stoppedAtStreamEnd = false;
	liveFlagCache = null;
	const onTimeUpdate = () => {
		void (async () => {
			if (!video.isConnected || document.querySelector("#movie_player") !== container) return;
			const { currentTime: current, duration } = video;
			if (stoppedAtStreamEnd) {
				// The seek in stopAtStreamEnd re-triggers timeupdate while paused at the end; only a
				// scrub away from the end re-arms the guard for this stream.
				if (Number.isFinite(duration) && current < duration - 0.5) stoppedAtStreamEnd = false;
				return;
			}
			if (!Number.isFinite(duration)) return;
			const isLive = await refreshIsLive(container);
			if (video.isConnected && isStreamEndCrossing(current, duration, isLive)) {
				stopAtStreamEnd(video);
			}
		})();
	};
	const onEnded = () => {
		// The ended event only fires at a true stream end (never at the live edge), so it stops
		// unconditionally - the crossing path above handles streams YouTube ends without one.
		if (video.isConnected) stopAtStreamEnd(video);
	};
	const onPlay = () => {
		// The user pressed play after a stop; the next end crossing stops again.
		stoppedAtStreamEnd = false;
		liveFlagCache = null;
	};
	eventManager.addEventListener(video, "timeupdate", onTimeUpdate, metadata.id);
	eventManager.addEventListener(video, "ended", onEnded, metadata.id);
	eventManager.addEventListener(video, "play", onPlay, metadata.id);
}
/**
 * YouTube's newer control bar sometimes folds the toggle away at load with an inline `display: none`, and while
 * it is folded the button is inert: a click, real or scripted, changes nothing. Removing the inline display makes
 * the toggle visible again and its handler responds (probed Dec 2026 on naturally folded loads: after removal a
 * scripted click flipped aria-checked, cleanly in the trial without an initialization race). Attempts therefore
 * unfold the toggle and click on a following retry. Only the
 * inline style counts, not the computed one: a stylesheet rule hiding the toggle (our own Hide Autoplay Button)
 * does not make its click handler inert, and must not stall the override. The player's autonav API is not used:
 * probed Dec 2026, calling setAutonav(false) left aria-checked unchanged in most runs and raced YouTube's
 * account re-initialization in the rest, so it cannot satisfy the stability check below. Only a real toggle
 * click reliably flips the state and persists the choice to the account.
 */
function isToggleFolded(toggle: HTMLButtonElement): boolean {
	return toggle.style.display === "none";
}
// Restore autoplay to the state before the feature first intervened.
function makeDisableTask(): () => boolean {
	return (): boolean => {
		if (!isWatchPage() || previousAutoPlayState === null) return true;
		const toggle = document.querySelector<HTMLButtonElement>(".ytp-autonav-toggle");
		if (!toggle) return false;
		const current = readAutoPlayState();
		if (current === previousAutoPlayState) {
			previousAutoPlayState = null;
			hasOverriddenDefault = false;
			resetToggleClicks();
			return true;
		}
		setAutoPlay(toggle, previousAutoPlayState);
		return false;
	};
}
function makeEnableTask(): () => boolean {
	let settleAttempts = 0;

	return (): boolean => {
		if (hasOverriddenDefault) return true;
		const toggle = document.querySelector<HTMLButtonElement>(".ytp-autonav-toggle");
		if (!toggle) return false;
		watchToggleForUserClicks(toggle);
		const current = readAutoPlayState();

		if (current === null) {
			settleAttempts++;
			if (settleAttempts < 10) return false;
			// After 10 retries the state is unreachable.
			previousAutoPlayState ??= false;
			hasOverriddenDefault = true;
			return true;
		}
		/**
		 * aria-checked can briefly read a premature "false" just after playback starts, so a "false" is only trusted
		 * once it has settled. A "true" is what the user had, so it is remembered as soon as it shows.
		 */
		if (current) previousAutoPlayState ??= true;
		else {
			settleAttempts++;
			if (settleAttempts < 10) return false;
		}
		/**
		 * The override only counts as done once the toggle reports "off" and keeps reporting it. A dropped click, or
		 * a state that YouTube resets a moment later, would otherwise end the work with autoplay still on.
		 */
		if (!turnAutoPlayOff(toggle)) return false;
		previousAutoPlayState ??= false;
		hasOverriddenDefault = true;
		return true;
	};
}

function makeNavigateTask(): () => boolean {
	/**
	 * Every video is re-checked: YouTube re-initializes the toggle from the account setting shortly after a
	 * navigation, which can turn autoplay back on after an earlier video was already switched off. A user click
	 * on the toggle is respected for the current video only (see userChoseAutoPlay), never for later ones.
	 */
	return (): boolean => {
		const toggle = document.querySelector<HTMLButtonElement>(".ytp-autonav-toggle");
		if (!toggle) return false;
		watchToggleForUserClicks(toggle);
		if (readAutoPlayState() === null) return false;
		return turnAutoPlayOff(toggle);
	};
}
// Read the live autoplay state, re-querying so we never read a detached node.
function readAutoPlayState(): Nullable<boolean> {
	const toggle = document.querySelector(".ytp-autonav-toggle-button");
	return toggle ? toggle.getAttribute("aria-checked") === "true" : null;
}

/**
 * Whether the player still reports the current video as live, cached briefly: the crossing check
 * runs on every timeupdate, and getVideoData is an async player round-trip. While a refresh is in
 * flight the last known value is assumed, so an unknown state never stops a live stream.
 */
async function refreshIsLive(container: YouTubePlayerDiv): Promise<boolean> {
	if (liveFlagCache && Date.now() - liveFlagCache.at < LIVE_FLAG_CACHE_MS) {
		return liveFlagCache.isLive;
	}
	if (liveFlagInFlight) return liveFlagCache?.isLive ?? true;
	liveFlagInFlight = true;
	try {
		const data = await container.getVideoData();
		liveFlagCache = { at: Date.now(), isLive: data?.isLive === true };
		return liveFlagCache.isLive;
	} catch {
		return liveFlagCache?.isLive ?? true;
	} finally {
		liveFlagInFlight = false;
	}
}

function resetToggleClicks(): void {
	toggleClickAttempts = 0;
	stableOffReads = 0;
	userChoseAutoPlay = false;
}

/**
 * Clicks the toggle to reach the wanted state. A folded toggle is made visible by removing its inline display
 * and left for the caller's next retry to click; a toggle already in the wanted state is not clicked.
 */
function setAutoPlay(toggle: HTMLButtonElement, enabled: boolean): boolean {
	if (readAutoPlayState() === enabled) return true;
	if (isToggleFolded(toggle)) {
		toggle.style.removeProperty("display");
		return false;
	}
	toggle.click();
	return true;
}

/** Holds the last frame paused and steps back from the boundary so the ended advance never fires. */
function stopAtStreamEnd(video: HTMLVideoElement) {
	if (stoppedAtStreamEnd) return;
	stoppedAtStreamEnd = true;
	video.pause();
	const { currentTime, duration } = video;
	if (Number.isFinite(duration) && duration > 0) {
		try {
			// Step back from where playback actually is, never to duration-1: on a still-live DVR
			// window that is the live edge, and seeking there just resumes the broadcast.
			video.currentTime = Math.max(0, Math.min(currentTime, duration - 1));
		} catch {
			// A live element that has fully unloaded may refuse the seek; staying paused is the stop.
		}
	}
}

/**
 * Clicks the autoplay toggle and reports whether autoplay ended up off. YouTube flips aria-checked in its own
 * click handler, so a click that landed shows immediately; a click aimed at a player YouTube has not finished
 * wiring up - which is what an in-page navigation onto a watch page leaves behind - is dropped and leaves the
 * toggle on, so the caller has to try again on a later attempt rather than treat the click as done.
 * Attempt spacing is owned by playerRetry (minIntervalBetweenAttempts); this budget only decides when to stop
 * clicking for the current video.
 */
function turnAutoPlayOff(toggle: HTMLButtonElement): boolean {
	if (userChoseAutoPlay) return true;
	if (readAutoPlayState() === false) {
		stableOffReads++;
		return stableOffReads >= STABLE_OFF_READS;
	}
	stableOffReads = 0;
	/**
	 * A folded toggle ignores clicks. Make it visible by removing the inline fold instead of spending the click
	 * budget; the next attempt clicks the now-visible toggle.
	 */
	if (isToggleFolded(toggle)) {
		toggle.style.removeProperty("display");
		return false;
	}
	/**
	 * After a few dropped attempts, stop clicking so a toggle that never responds is not clicked forever. That is not
	 * success, though: reporting the override as done while autoplay is still on would end the work for this video,
	 * whereas the next video gets a fresh budget from onNavigate.
	 */
	if (toggleClickAttempts >= MAX_TOGGLE_CLICK_ATTEMPTS) return false;
	toggleClickAttempts++;
	setAutoPlay(toggle, false);
	return false;
}

function unbindStreamGuard() {
	unsubscribePlayerBus?.();
	unsubscribePlayerBus = null;
	eventManager.removeEventListeners(metadata.id);
	boundVideo = null;
	boundContainer = null;
}

function unwatchToggle(): void {
	if (!watchedToggle) return;
	watchedToggle.element.removeEventListener("click", watchedToggle.handler, { capture: true });
	watchedToggle = null;
}

function watchToggleForUserClicks(toggle: HTMLButtonElement): void {
	if (watchedToggle?.element === toggle) return;
	unwatchToggle();
	const handler = (event: MouseEvent) => {
		if (event.isTrusted) userChoseAutoPlay = true;
	};
	toggle.addEventListener("click", handler, { capture: true });
	watchedToggle = { element: toggle, handler };
}

export default createFeature({
	...metadata,
	onConfigChange: (config) => {
		streamGuardEnabled = config.disableStreamAutoplay;
		/**
		 * Switching the feature off lets it override again when it is re-enabled. This also covers a switch made off
		 * a watch page, where onDisable never runs.
		 */
		if (!config.enabled) {
			hasOverriddenDefault = false;
			resetToggleClicks();
			unbindStreamGuard();
			return;
		}
		if (streamGuardEnabled) {
			bindStreamGuard();
			armStreamGuardBus();
		} else {
			unbindStreamGuard();
		}
	},
	onDisable: () => {
		unbindStreamGuard();
		void registry.playerRetry(metadata.id, [makeDisableTask()], ["disableAutoPlay"], {
			interval: 300,
			maxAttempts: 24,
			minIntervalBetweenAttempts: TOGGLE_CLICK_INTERVAL,
			waitForLoaded: true
		});
	},
	onEnable: (config) => {
		streamGuardEnabled = config.disableStreamAutoplay;
		registry.on(metadata.id, "events", () => {
			unwatchToggle();
			eventManager.removeEventListeners(metadata.id);
		});
		void registry.playerRetry(metadata.id, [makeEnableTask()], ["enableAutoPlay"], {
			interval: 300,
			maxAttempts: 30,
			minIntervalBetweenAttempts: TOGGLE_CLICK_INTERVAL,
			waitForLoaded: true
		});
		if (streamGuardEnabled) {
			bindStreamGuard();
			armStreamGuardBus();
		}
	},
	onNavigate: () => {
		// Each video gets its own click budget, stability count and user-choice latch; all three otherwise
		// reset only on disable, which would let one video's outcome stick to every later video.
		toggleClickAttempts = 0;
		stableOffReads = 0;
		userChoseAutoPlay = false;
		void registry.playerRetry(metadata.id, [makeNavigateTask()], ["navigateAutoPlay"], {
			interval: 300,
			maxAttempts: 30,
			minIntervalBetweenAttempts: TOGGLE_CLICK_INTERVAL,
			waitForLoaded: true
		});
		if (streamGuardEnabled) {
			boundVideo = null;
			boundContainer = null;
			bindStreamGuard();
			armStreamGuardBus();
		}
	}
});
