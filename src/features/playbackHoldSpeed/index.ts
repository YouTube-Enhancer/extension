import "./index.css";

import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { setPlayerSpeed } from "@/src/features/playerSpeed";
import { modifyElementClassList } from "@/src/utils/dom/classList";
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
// Body class held while the custom hold speed is on screen; the stylesheet hides YouTube's native
// "2x" hold badge under it (see index.css). At exactly the native speed the badge is accurate, so
// the class is only applied when the configured hold speed differs from it.
const HOLDING_CLASS = "yte-playback-hold-speed-active";
const NATIVE_HOLD_SPEED = 2;

const {
	defaults: { holdSpeed: defaultHoldSpeed }
} = metadata;

let activeHold: Nullable<ActiveHold> = null;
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
	syncNativeHoldBadge();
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
	if (activeHold.applied && activeHold.displayOwnsHold) {
		activeHold.displayOwnsHold = false;
		syncNativeHoldBadge();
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
	if (!activeHold) {
		setHoldingClass(false);
		return;
	}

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
	syncNativeHoldBadge();
	if (applied) {
		pendingRestorationSpeed = initialSpeed;
		if (showRevertOSD) manageOSD(initialSpeed);
		queueSpeedUpdate(initialSpeed, holdGeneration, true);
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

/** Toggles the body class that hides YouTube's native hold badge (see index.css). */
function setHoldingClass(active: boolean) {
	modifyElementClassList(active ? "add" : "remove", {
		className: HOLDING_CLASS,
		element: document.body
	});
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

/**
 * Keeps the native-badge body class in step with the applied hold: present only while the custom
 * hold owns the display at a speed other than YouTube's own 2x, so the badge never contradicts the
 * OSD (and returns the moment the hold ends, the setting returns to 2 mid-hold, or a drag takes over).
 */
function syncNativeHoldBadge() {
	setHoldingClass(
		Boolean(activeHold?.applied && activeHold.displayOwnsHold) && holdSpeed !== NATIVE_HOLD_SPEED
	);
}

export default createFeature({
	...metadata,
	onConfigChange: ({ holdSpeed: nextHoldSpeed }) => {
		holdSpeed = nextHoldSpeed;
		// A hold already on screen follows the new setting instead of leaving the old value in place.
		if (activeHold?.applied) {
			manageOSD(holdSpeed);
			queueSpeedUpdate(holdSpeed, activeHold.generation);
			syncNativeHoldBadge();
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
