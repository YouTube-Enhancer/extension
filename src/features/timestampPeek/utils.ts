import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { suspendMiniPlayerOverlay } from "@/src/features/miniPlayer";
import { delay } from "@/src/utils/async";
import { createStyledElement } from "@/src/utils/dom/elements";
import { subscribeToDomMutations } from "@/src/utils/dom/observers/domMutationBus";
import { timestampElementSelector } from "@/src/utils/dom/selectors";
import { clamp } from "@/src/utils/math";

const timestampsWithListeners = new Set<HTMLElement>();
const CLICK_GRACE_MS = 450;
const OVERLAY_LEAVE_HIDE_MS = 120;

const state: {
	hideTimer: Nullable<number>;
	originalVideoStyles: Nullable<{
		height: string;
		objectFit: string;
		width: string;
	}>;
	overlayParent: Nullable<HTMLElement>;
	placeholder: Nullable<HTMLDivElement>;
	/** Bumped by every preview start and every restore, so a preview that was ended mid-way does not carry on. */
	previewGeneration: number;
	/**
	 * Where playback goes back to once the preview ends. Captured when a preview starts from ordinary playback
	 * and held until the restore, so re-entering the timestamp, or moving on to the next one while the preview
	 * is up, does not replace it with the preview's own position.
	 */
	previewRestore: Nullable<{ time: number; wasPlaying: boolean }>;
	restoreMiniPlayerOverlay: Nullable<() => void>;
} = {
	hideTimer: null,
	originalVideoStyles: null,
	overlayParent: null,
	placeholder: null,
	previewGeneration: 0,
	previewRestore: null,
	restoreMiniPlayerOverlay: null
};

const getVideo = () => document.querySelector<HTMLVideoElement>("video.html5-main-video");

const getOverlay = () =>
	document.getElementById("yte-timestamp-peek-overlay") as Nullable<HTMLDivElement>;

const getShield = () =>
	document.getElementById("yte-timestamp-peek-hover-shield") as Nullable<HTMLDivElement>;

export function getTimestampFromString(href: string) {
	const tParam = new URLSearchParams(href).get("t") ?? "0";
	return parseInt(tParam, 10);
}

export function getVideoHref() {
	const {
		location: { search }
	} = window;
	const v = new URLSearchParams(search).get("v");
	return v ? `/watch?v=${v}` : null;
}

export async function handleTimestampElementsHover() {
	const href = getVideoHref();
	if (!href) return;
	const playerContainer = document.querySelector<YouTubePlayerDiv>("div#movie_player");
	if (!playerContainer) return;
	const videoLength = await playerContainer.getDuration();
	const timestampLinks = document.querySelectorAll<HTMLElement>(
		`${timestampElementSelector}[href^='${href}']`
	);
	timestampLinks.forEach((el) => {
		const ts = getTimestampFromString(el.getAttribute("href")!);
		if (!isValidTimestamp(ts, videoLength)) return;
		handleTimestampHover(el, ts);
	});
}

/**
 * Behavior:
 * - Hover timestamp -> show preview overlay (using the real video element).
 * - Leaving timestamp starts a grace timer.
 *   - If user moves into overlay, cancel timer (keep preview visible).
 *   - If user clicks overlay -> scroll top + keep playing at preview time.
 *   - If user leaves overlay (and hasn’t clicked) -> hide + restore.
 * - Invisible "hover shield" prevents accidental hover of nearby timestamps while traveling to the overlay.
 */
export function handleTimestampHover(el: HTMLElement, timestamp: number) {
	if (timestampsWithListeners.has(el)) return;
	timestampsWithListeners.add(el);
	let committedByUser = false;
	const hideAndRestore = async () => {
		const video = getVideo();
		if (!video) return;
		const { previewRestore: restore } = state;
		await previewTimestamp(el, timestamp, false);
		if (committedByUser) {
			hideShield();
			return;
		}
		// No restore point means no preview was ever recorded (the enter handler bails before
		// recording one when the video is absent): there is nothing to seek back to, so seeking
		// would discard the playback position. The shield still has to go in every path.
		if (restore) {
			video.currentTime = restore.time;
			if (!restore.wasPlaying) video.pause();
		}
		hideShield();
	};
	const mouseEnterHandler = async () => {
		cancelHideTimer();
		const video = getVideo();
		if (!video) return;
		if (!state.previewRestore) {
			const { currentTime: time, paused } = video;
			state.previewRestore = { time, wasPlaying: !paused };
		}
		committedByUser = false;
		/**
		 * The overlay's own listeners go on before the preview starts. The preview waits for its seek and its play to
		 * go through, which a slow connection, or a position YouTube declines to serve, can hold up indefinitely, and
		 * a click or a leave in the meantime has to be heard all the same. The listeners of the previous hover are
		 * dropped first, so only this hover's state answers.
		 */
		const overlay = getOrCreateOverlay();
		eventManager.removeEventListenersForTarget(overlay, "timestampPeek");
		eventManager.addEventListener(overlay, "mouseenter", cancelHideTimer, "timestampPeek");
		eventManager.addEventListener(
			overlay,
			"mouseleave",
			() => {
				if (committedByUser) return;
				scheduleHide(() => {
					void hideAndRestore();
				}, OVERLAY_LEAVE_HIDE_MS);
			},
			"timestampPeek"
		);
		eventManager.addEventListener(
			overlay,
			"click",
			(evt) => {
				void (async () => {
					evt.preventDefault();
					evt.stopPropagation();
					committedByUser = true;
					cancelHideTimer();
					const video = getVideo();
					if (!video) return;
					const { currentTime } = video;
					await previewTimestamp(el, timestamp, false);
					hideShield();
					window.scrollTo({
						behavior: "smooth",
						top: 0
					});
					video.currentTime = currentTime;
					try {
						await video.play();
					} catch (err) {
						if (!(err instanceof DOMException && err.name === "NotAllowedError")) {
							console.error("[timestampPeek] Failed to resume playback after seek:", err);
						}
					}
				})();
			},
			"timestampPeek"
		);
		await previewTimestamp(el, timestamp, true);
	};

	const commitHandler = (event: MouseEvent | PointerEvent) => {
		if ("button" in event && event.button !== 0) return;
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		committedByUser = true;
		cancelHideTimer();
		hideShield();
		void previewTimestamp(el, timestamp, false);
	};
	const mouseLeaveHandler = () => {
		const overlay = getOrCreateOverlay();
		positionShieldBetween(el, overlay);
		scheduleHide(() => void hideAndRestore(), CLICK_GRACE_MS);
	};
	eventManager.addEventListener(el, "mouseenter", () => void mouseEnterHandler(), "timestampPeek");
	eventManager.addEventListener(el, "mouseleave", mouseLeaveHandler, "timestampPeek");
	eventManager.addEventListener(
		el,
		"pointerdown",
		(e) => void commitHandler(e as MouseEvent),
		"timestampPeek"
	);
}

export async function observeTimestampElements(): Promise<Nullable<() => void>> {
	const href = getVideoHref();
	if (!href) return null;
	const playerContainer = document.querySelector<YouTubePlayerDiv>("div#movie_player");
	if (!playerContainer) return null;
	const videoLength = await playerContainer.getDuration();
	const selector = `${timestampElementSelector}[href^='${href}']`;
	// The timestamp anchor is a descendant of the attributed-string element YouTube
	// inserts, so the descendant scan is required to find it.
	const unsubscribe = subscribeToDomMutations(
		selector,
		(elements) => {
			for (const el of elements) {
				processNode(el as HTMLElement, href, videoLength);
			}
		},
		{ deep: true }
	);
	return unsubscribe;
}

export function resetState() {
	cancelHideTimer();
	state.originalVideoStyles = null;
	state.overlayParent = null;
	state.placeholder = null;
	state.previewRestore = null;
	state.restoreMiniPlayerOverlay?.();
	state.restoreMiniPlayerOverlay = null;
	timestampsWithListeners.clear();
}

/**
 * Moves the real video element back into the player and hides the overlay. The preview borrows the player's
 * own video element, so this has to run before the overlay is removed - on disable and on navigation -
 * or the player is left without a video.
 */
export function restorePreviewedVideo() {
	state.previewGeneration++;
	cancelHideTimer();
	hideShield();
	const video = getVideo();
	if (video && state.overlayParent && state.placeholder) {
		state.overlayParent.insertBefore(video, state.placeholder);
		state.placeholder.remove();
		state.placeholder = null;
		state.overlayParent = null;
		if (state.originalVideoStyles) {
			Object.assign(video.style, state.originalVideoStyles);
			state.originalVideoStyles = null;
		}
	}
	const overlay = document.getElementById("yte-timestamp-peek-overlay");
	if (overlay) overlay.style.display = "none";
	state.previewRestore = null;
	state.restoreMiniPlayerOverlay?.();
	state.restoreMiniPlayerOverlay = null;
}

function cancelHideTimer() {
	if (state.hideTimer !== null) {
		clearTimeout(state.hideTimer);
		state.hideTimer = null;
	}
}

function getOrCreateHoverShield(): HTMLDivElement {
	let shield = getShield();
	if (!shield) {
		shield = createStyledElement({
			elementId: "yte-timestamp-peek-hover-shield",
			elementType: "div",
			styles: {
				background: "transparent",
				display: "none",
				pointerEvents: "auto",
				position: "fixed",
				zIndex: "9998"
			}
		});
		document.body.appendChild(shield);
	}
	return shield;
}

function getOrCreateOverlay(): HTMLDivElement {
	let overlay = getOverlay();
	if (!overlay) {
		overlay = createStyledElement({
			elementId: "yte-timestamp-peek-overlay",
			elementType: "div",
			styles: {
				cursor: "pointer",
				display: "none",
				height: "225px",
				pointerEvents: "auto",
				position: "fixed",
				width: "400px",
				zIndex: "9999"
			}
		});
		document.body.appendChild(overlay);
	}
	return overlay;
}

function hideShield() {
	const shield = getShield();
	if (shield) shield.style.display = "none";
}

function isValidTimestamp(ts: number, videoLength: number) {
	return !Number.isNaN(ts) && ts >= 0 && ts <= videoLength;
}

function positionOverlay(element: HTMLElement, overlay: HTMLElement) {
	const { bottom, left, top, width } = element.getBoundingClientRect();
	const margin = 8;
	const { offsetWidth: overlayWidth } = overlay;
	const { offsetHeight: overlayHeight } = overlay;
	let x = left + width / 2 - overlayWidth / 2;
	x = clamp(x, margin, window.innerWidth - overlayWidth - margin);
	const above = top - overlayHeight - margin;
	const below = bottom + margin;
	const y = above >= margin || below + overlayHeight > window.innerHeight ? above : below;
	// The upper bound is floored at `margin` so a taller-than-viewport overlay pins to the top edge.
	const maxY = Math.max(margin, window.innerHeight - overlayHeight - margin);
	overlay.style.transform = `translate(${x}px, ${clamp(y, margin, maxY)}px)`;
}

function positionShieldBetween(timestampEl: HTMLElement, overlay: HTMLElement) {
	const shield = getOrCreateHoverShield();
	requestAnimationFrame(() => {
		if (overlay.style.display === "none") {
			shield.style.display = "none";
			return;
		}
		const ts = timestampEl.getBoundingClientRect();
		const ov = overlay.getBoundingClientRect();
		const pad = 8;
		const left = Math.min(ts.left, ov.left) - pad;
		const top = Math.min(ts.top, ov.top) - pad;
		const right = Math.max(ts.right, ov.right) + pad;
		const bottom = Math.max(ts.bottom, ov.bottom) + pad;
		shield.style.left = `${Math.max(0, left)}px`;
		shield.style.top = `${Math.max(0, top)}px`;
		shield.style.width = `${Math.min(window.innerWidth, right) - Math.max(0, left)}px`;
		shield.style.height = `${Math.min(window.innerHeight, bottom) - Math.max(0, top)}px`;
		shield.style.display = "block";
	});
}

async function previewTimestamp(element: HTMLElement, timestamp: number, show: boolean) {
	const video = getVideo();
	if (!video) return;
	const overlay = getOrCreateOverlay();
	if (show) {
		const generation = ++state.previewGeneration;
		const { style } = video;
		state.originalVideoStyles = {
			height: style.height,
			objectFit: style.objectFit,
			width: style.width
		};
		if (!state.placeholder) {
			const { parentElement } = video;
			if (!parentElement) return;
			const { height, width } = video.getBoundingClientRect();
			state.placeholder = document.createElement("div");
			state.placeholder.id = "yte-timestamp-peek-placeholder";
			Object.assign(state.placeholder.style, {
				height: `${height}px`,
				width: `${width}px`
			});
			parentElement.insertBefore(state.placeholder, video);
			state.overlayParent = parentElement;
		}
		overlay.replaceChildren();
		overlay.appendChild(video);
		overlay.style.display = "block";
		positionOverlay(element, overlay);
		video.pause();
		await seekVideo(video, timestamp);
		/**
		 * The preview was ended while the seek was pending: by a leave, a click, a newer preview, disable or
		 * navigation. The video is back in the player, so it must not be played, nor the mini-player overlay
		 * suspended, on this preview's behalf.
		 */
		if (generation !== state.previewGeneration) return;
		state.restoreMiniPlayerOverlay ??= suspendMiniPlayerOverlay();
		try {
			await video.play();
		} catch (err) {
			if (!(err instanceof DOMException && err.name === "AbortError")) {
				console.error("[timestampPeek] Failed to play video in mini-player:", err);
			}
		}
	} else {
		restorePreviewedVideo();
	}
}

function processNode(node: HTMLElement, href: string, duration: number) {
	if (!node.matches?.(`${timestampElementSelector}[href^='${href}']`)) return;
	const ts = getTimestampFromString(node.getAttribute("href")!);
	if (!isValidTimestamp(ts, duration)) return;
	handleTimestampHover(node, ts);
}

function scheduleHide(fn: () => void, delay: number) {
	cancelHideTimer();
	state.hideTimer = window.setTimeout(() => {
		state.hideTimer = null;
		fn();
	}, delay);
}
async function seekVideo(video: HTMLVideoElement, time: number) {
	const target = Math.max(0, time);
	if (Math.abs(video.currentTime - target) < 0.05) return;
	const seeked = new Promise<void>((resolve) => {
		video.addEventListener("seeked", () => resolve(), { once: true });
	});
	video.currentTime = target;
	await Promise.race([seeked, delay(200)]);
}
