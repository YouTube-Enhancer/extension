import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { setPlayerSpeed } from "@/src/features/playerSpeed";
import { getOSDConfig, showOSD } from "@/src/utils/osd";
import { isShortsPage } from "@/src/utils/url";

import { metadata } from "./index.metadata";

interface ActiveHold {
	applied: boolean;
	displayOwnsHold: boolean;
	generation: number;
	initialSpeed: number;
	startX: number;
	startY: number;
}

const MAX_SPEED = 16;
// YouTube's native hold-to-2x fires ~500 ms after mousedown (probed 2026-12-29: ratechange to 2 at
// 518-524 ms, with the ytp-unified-seek-hide-controls classes) and does not re-assert the rate for the
// rest of the hold: a later write (video.playbackRate or the player API) sticks until mouseup. The hold
// timer therefore waits slightly past the native delay, so the configured hold speed is written after
// YouTube's own 2x and is the value that survives the hold.
const HOLD_DELAY_MS = 600;
// Pointer travel past this before the hold timer fires cancels the pending hold (the press belongs to
// YouTube's click toggling, or to the separate drag gesture feature if that is enabled). One drag
// segment (10px): a real pointer's stationary jitter routinely exceeds a few px within the hold
// delay, and cancelling on that made the custom hold silently never apply on real hardware while
// passing every synthetic-mouse spec (Dec 2026 user report).
const HOLD_MOVE_THRESHOLD_PX = 10;
// YouTube's native hold badge (`.ytp-unified-seek-text`, the pill at the scrubber, plus the
// `.ytp-speedmaster-label` edu overlay) always announces the native 2x. Instead of hiding it,
// the feature overwrites its text with the configured speed from the moment the press starts
// (probed Dec 2026: YouTube writes the text once at session start and never rewrites it during
// the session, so an overwrite sticks; the pill then collapses on its own after ~1s like stock).
// At exactly the native speed the badge is already accurate, so no override runs then.
const NATIVE_HOLD_SPEED = 2;
const BADGE_TEXT_SELECTORS = [".ytp-unified-seek-text", ".ytp-speedmaster-label"];

const {
	defaults: { holdSpeed: defaultHoldSpeed }
} = metadata;

let activeHold: Nullable<ActiveHold> = null;
let badgeObserver: Nullable<MutationObserver> = null;
let holdGeneration = 0;
let holdSpeed = defaultHoldSpeed;
let holdTimer: Nullable<number> = null;
let holdOsdInterval: Nullable<number> = null;
let preventNextClick = false;
let preventNextClickTimeout: Nullable<number> = null;
let pendingRestorationSpeed: Nullable<number> = null;
let pendingOSDSpeed: Nullable<number> = null;
let osdAnimationFrame: Nullable<number> = null;
let speedUpdateQueue = Promise.resolve();

/** Attaches the document and window listeners that drive the hold, all scoped to this feature's id. */
function addHoldListeners() {
	eventManager.addEventListener(document, "mousedown", handleMouseDown, metadata.id, true);
	eventManager.addEventListener(document, "mousemove", handleMouseMove, metadata.id);
	eventManager.addEventListener(document, "mouseup", handleMouseUp, metadata.id);
	eventManager.addEventListener(document, "mouseleave", handleMouseUp, metadata.id);
	eventManager.addEventListener(document, "click", stopHoldClick, metadata.id, true);
	eventManager.addEventListener(window, "blur", () => handleMouseUp(), metadata.id);
}

/** Writes the configured speed into YouTube's native hold badge text elements, if they differ. */
function applyBadgeText() {
	const formatted = `${holdSpeed}x`;
	for (const selector of BADGE_TEXT_SELECTORS) {
		for (const el of document.querySelectorAll<HTMLElement>(selector)) {
			if (el.textContent?.trim() !== formatted) el.textContent = formatted;
		}
	}
}

/**
 * Applies the configured hold speed through the serialized queue and OSD. Only a playing video is
 * sped up: on a paused player the press is YouTube's click-to-play, not a hold (YouTube still runs
 * its own native hold from paused, which briefly plays at 2x and re-pauses on release).
 */
function applyHold(generation: number) {
	if (!activeHold || activeHold.generation !== generation) return;
	const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
	if (!video || video.paused) return;

	activeHold.applied = true;
	manageOSD(holdSpeed);
	queueSpeedUpdate(holdSpeed, generation);
	applyBadgeText();
	startHoldOsdRefresh();
}

/** Cancels a pending hold timer, if any (pointer moved, press ended, or the feature was torn down). */
function clearHoldTimer() {
	if (holdTimer !== null) {
		clearTimeout(holdTimer);
		holdTimer = null;
	}
}

/**
 * Returns the player element the event landed on, or null when the event is outside the player or over a
 * surface the hold should not capture (controls chrome, end screens).
 */
function getPlayerTarget(event: MouseEvent): Nullable<Element> {
	const { target } = event;
	if (!(target instanceof Element)) return null;
	if (
		Element.prototype.closest.call(
			target,
			".ytp-chrome-bottom, .ytp-chrome-top, .ytp-ce-element, .ytp-popup, .ytp-settings-menu"
		)
	)
		return null;
	if (target instanceof HTMLVideoElement) return target;
	return Element.prototype.closest.call(target, ".html5-video-player, .ytp-player-content");
}

/**
 * Starts a hold on left mousedown over the player: snapshots the current playback rate as the baseline
 * and arms the hold timer.
 */
function handleMouseDown(event: MouseEvent) {
	if (event.button !== 0 || !getPlayerTarget(event)) return;
	const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
	if (!video) return;

	const currentSpeed = pendingRestorationSpeed ?? video.playbackRate;
	pendingRestorationSpeed = null;
	holdGeneration++;
	activeHold = {
		applied: false,
		displayOwnsHold: true,
		generation: holdGeneration,
		initialSpeed: currentSpeed,
		startX: event.clientX,
		startY: event.clientY
	};
	scheduleHold(holdGeneration);
	startBadgeOverride();
}

/**
 * Watches pointer travel during the press: moving past the hold threshold before the timer fires
 * cancels the pending hold. Moving after the hold applied hands the display to whoever takes over
 * the press next (the drag gesture feature, if enabled) - the speed restore on release still runs,
 * but the OSD refresh and badge hiding stop claiming a hold that is no longer a hold.
 */
function handleMouseMove(event: MouseEvent) {
	if (!activeHold || event.buttons === 0) return;
	const { startX, startY } = activeHold;
	if (Math.hypot(event.clientX - startX, event.clientY - startY) <= HOLD_MOVE_THRESHOLD_PX) return;
	clearHoldTimer();
	if (!activeHold.applied) {
		// Cancelled before applying: hand the badge back to YouTube's native text (the drag
		// gesture, if enabled, overwrites it with the drag speed on its next write).
		stopBadgeOverride(true);
	} else if (activeHold.displayOwnsHold) {
		activeHold.displayOwnsHold = false;
		stopBadgeOverride(true);
		stopHoldOsdRefresh();
	}
}

/**
 * Ends the active hold: if the custom speed was applied, suppresses the trailing click so the press
 * does not also toggle playback, and queues a revert to the pre-hold speed. A plain quick click is
 * left entirely to YouTube.
 */
function handleMouseUp(event?: MouseEvent, showRevertOSD = true) {
	clearHoldTimer();
	stopHoldOsdRefresh();
	stopBadgeOverride(false);
	if (!activeHold) return;

	const { applied, initialSpeed } = activeHold;
	if (applied && Boolean(event && getPlayerTarget(event))) {
		preventNextClick = true;
		if (preventNextClickTimeout !== null) clearTimeout(preventNextClickTimeout);
		preventNextClickTimeout = window.setTimeout(() => {
			preventNextClick = false;
			preventNextClickTimeout = null;
		}, 100);
	}
	activeHold = null;
	holdGeneration++;
	if (applied) {
		pendingRestorationSpeed = initialSpeed;
		if (showRevertOSD) manageOSD(initialSpeed);
		queueSpeedUpdate(initialSpeed, holdGeneration, true);
		scheduleRestoreChecks(initialSpeed, holdGeneration);
	}
}

/**
 * Coalesces OSD updates into one per animation frame, avoiding repeated canvas setup during the
 * hold refresh ticks while ensuring the latest speed is displayed.
 */
function manageOSD(speed: number) {
	pendingOSDSpeed = speed;
	if (osdAnimationFrame !== null) return;

	osdAnimationFrame = requestAnimationFrame(() => {
		osdAnimationFrame = null;
		const displaySpeed = pendingOSDSpeed;
		pendingOSDSpeed = null;
		if (displaySpeed === null) return;

		const onScreenDisplay = getOSDConfig();
		if (!onScreenDisplay) return;

		const displayValue = { max: MAX_SPEED, type: "speed" as const, value: displaySpeed };

		const playerContainer = document.querySelector<YouTubePlayerDiv>("div#movie_player");
		const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
		const videoParentDiv = video?.parentElement;

		const preferred = isShortsPage() ? videoParentDiv : playerContainer;
		const fallback = isShortsPage() ? playerContainer : videoParentDiv;
		const target = (preferred ?? fallback) as Nullable<YouTubePlayerDiv>;
		if (target instanceof HTMLDivElement) {
			showOSD(onScreenDisplay, target, displayValue, "text");
		}
	});
}

/**
 * Serializes playback-rate writes onto a single promise chain so they apply in order, and drops any write
 * whose hold generation is no longer current (a newer mousedown or mouseup superseded it).
 */
function queueSpeedUpdate(speed: number, generation: number, preserve = false) {
	speedUpdateQueue = speedUpdateQueue
		.catch(() => undefined)
		.then(async () => {
			if (!preserve && generation !== holdGeneration) return undefined;
			await setPlayerSpeed(speed);
			return undefined;
		})
		.catch((error) => {
			console.error("[playbackHoldSpeed] Failed to set playback speed:", error);
		});
}

/**
 * Ends any hold still in progress and clears its timers. Listener removal is owned by the
 * disposer registered in onEnable, so it also runs when onDisable is skipped on page teardown.
 */
function resetHoldState() {
	handleMouseUp(undefined, false);
	if (preventNextClickTimeout !== null) {
		clearTimeout(preventNextClickTimeout);
		preventNextClickTimeout = null;
	}
	preventNextClick = false;
	if (osdAnimationFrame !== null) {
		cancelAnimationFrame(osdAnimationFrame);
		osdAnimationFrame = null;
	}
	pendingOSDSpeed = null;
}

/**
 * Arms the press-and-hold timer for one press: if the pointer is still down (same generation) when it
 * fires, the configured hold speed replaces YouTube's native 2x for the rest of the hold.
 */
function scheduleHold(generation: number) {
	clearHoldTimer();
	holdTimer = window.setTimeout(() => {
		holdTimer = null;
		applyHold(generation);
	}, HOLD_DELAY_MS);
}

/**
 * Silently re-asserts the pre-hold baseline shortly after release, for the same reason as the
 * drag gesture's version: YouTube's native session end can write its snapshot rate after our
 * restore (its snapshot is taken when its session initializes, which in some browsers is
 * after our apply). Generation-guarded; see playbackSpeedBoostGesture's copy for details.
 */
function scheduleRestoreChecks(initialSpeed: number, generation: number) {
	// Window extended to 6s for the same late native session-end write as the drag gesture's
	// version (Dec 2026 recurrence in real Chrome past the old 1800ms check).
	for (const delay of [700, 1800, 3500, 6000]) {
		window.setTimeout(() => {
			if (generation !== holdGeneration || activeHold) return;
			const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
			if (video && video.playbackRate !== initialSpeed) {
				queueSpeedUpdate(initialSpeed, generation, true);
			}
		}, delay);
	}
}

/**
 * Watches the player for YouTube's native hold badge spawning and overwrites its speed text
 * with the configured hold speed from the first frame it exists, so the pill never flashes
 * the native "2x" (Dec 2026 user report). Started on mousedown, before the native session
 * begins; at the native speed itself there is nothing to override.
 */
function startBadgeOverride() {
	stopBadgeOverride(false);
	if (holdSpeed === NATIVE_HOLD_SPEED) return;
	const player = document.querySelector("#movie_player");
	if (!player) return;
	applyBadgeText();
	badgeObserver = new MutationObserver(() => {
		applyBadgeText();
	});
	badgeObserver.observe(player, { characterData: true, childList: true, subtree: true });
}

/**
 * Re-shows the OSD periodically while the hold owns the display. The OSD manager fades its readout
 * out after the configured hide time (probed: painted at ~500 ms, gone by ~1500 ms of a stationary
 * hold), and nothing else redraws it while the pointer sits still. Without this the hold speed
 * readout vanishes mid-hold.
 */
function startHoldOsdRefresh() {
	stopHoldOsdRefresh();
	holdOsdInterval = window.setInterval(() => {
		if (!activeHold?.applied || !activeHold.displayOwnsHold) return;
		manageOSD(holdSpeed);
		applyBadgeText();
		// Re-assert after a late native write: YouTube's own hold timer can land after ours in
		// some browsers and snap the rate back to 2 mid-hold (Dec 2026 user report: rate and
		// badge stuck at the native 2x despite the custom hold applying in Chromium probes).
		const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
		if (video && !video.paused && video.playbackRate !== holdSpeed) {
			queueSpeedUpdate(holdSpeed, activeHold.generation);
		}
	}, 700);
}

/**
 * Stops watching the badge. With `restore`, any text we overwrote is put back to the native
 * "2x" (used when a drag takes over mid-hold and YouTube's session continues at native speed);
 * on press end the session ends anyway, so no restore is needed.
 */
function stopBadgeOverride(restore: boolean) {
	badgeObserver?.disconnect();
	badgeObserver = null;
	if (!restore) return;
	const formatted = `${holdSpeed}x`;
	for (const selector of BADGE_TEXT_SELECTORS) {
		for (const el of document.querySelectorAll<HTMLElement>(selector)) {
			if (el.textContent?.trim() === formatted) el.textContent = `${NATIVE_HOLD_SPEED}x`;
		}
	}
}

/**
 * Suppresses the click that trails a completed hold so it does not also toggle playback; only consumed
 * when the click lands on the player surface.
 */
function stopHoldClick(event: MouseEvent) {
	if (!preventNextClick) return;

	const isPlayerTarget = Boolean(getPlayerTarget(event));
	preventNextClick = false;
	if (preventNextClickTimeout !== null) {
		clearTimeout(preventNextClickTimeout);
		preventNextClickTimeout = null;
	}
	if (!isPlayerTarget) return;

	event.preventDefault();
	event.stopImmediatePropagation();
}

/** Stops the hold OSD refresh interval, if running (press ended or the feature was torn down). */
function stopHoldOsdRefresh() {
	if (holdOsdInterval !== null) {
		clearInterval(holdOsdInterval);
		holdOsdInterval = null;
	}
}

export default createFeature({
	...metadata,
	onConfigChange: ({ holdSpeed: nextHoldSpeed }) => {
		holdSpeed = nextHoldSpeed;
		// A hold already on screen follows the new setting instead of leaving the old value in place.
		if (activeHold?.applied) {
			manageOSD(holdSpeed);
			queueSpeedUpdate(holdSpeed, activeHold.generation);
			applyBadgeText();
			startBadgeOverride();
			startHoldOsdRefresh();
		}
	},
	onDisable: resetHoldState,
	onEnable: ({ holdSpeed: nextHoldSpeed }) => {
		holdSpeed = nextHoldSpeed;
		addHoldListeners();
		registry.on(metadata.id, "events", () => eventManager.removeEventListeners(metadata.id));
	},
	onNavigate: () => {
		handleMouseUp();
	}
});
