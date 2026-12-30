import type { Nullable } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";

import { metadata } from "./index.metadata";

/**
 * #1365: YouTube hides the progress-bar preview (the storyboard miniature in
 * `.ytp-tooltip.ytp-preview`) when a seek finishes loading, even though the pointer never
 * left the bar.
 *
 * Probed on the current player (Dec 2026, throttled so the seek really buffers): during
 * buffering the preview stays up while the pointer sweeps the bar, then at `seeked` YouTube
 * clears `ytp-progress-bar-hover`, and again when `buffering-mode` clears - the preview
 * tooltip drops to `display: none` and stays hidden with the pointer still over the bar. A
 * paused seek shows the same hide at `seeked` (there it is the only one: no
 * `buffering-mode` engages while paused). The spec's class-timeline samples pin a third
 * hide ~200-260 ms after `buffering-mode` clears: a dispatch at the clear moment shows the
 * preview, then hides it again at +~250 ms.
 *
 * The re-trigger that works is a synthetic `mouseover` dispatched on
 * `.ytp-progress-bar-padding` at the last pointer coordinates: it restores the hover class
 * and the preview with the timestamp for those coordinates (probed: the tooltip text updates
 * to the pointer position, so nothing stale is shown). Synthetic `mousemove`/`pointermove`
 * on the bar, the padding, or `elementFromPoint` do not restore it (each isolated in the
 * probe). The dispatches therefore fire three times per seek: right after `seeked` (covers
 * paused and instantly-buffered seeks), when `buffering-mode` clears, and once more after
 * that delayed hide (~250 ms) has fired.
 */
const FEATURE_ID = "keepScrubPreviewsVisible";
const progressBarContainerSelector = ".ytp-progress-bar-container";
const progressBarPaddingSelector = ".ytp-progress-bar-padding";
/** Past the probed ~200-260 ms delayed hide that follows `buffering-mode` clearing. */
const BUFFERING_CLEAR_REDISPATCH_MS = 400;

let lastHoverPosition: Nullable<{ clientX: number; clientY: number }> = null;
let seekedTimer: Nullable<ReturnType<typeof setTimeout>> = null;
let bufferingObserver: Nullable<MutationObserver> = null;

function clearPendingRedispatch(): void {
	if (seekedTimer !== null) {
		clearTimeout(seekedTimer);
		seekedTimer = null;
	}
	bufferingObserver?.disconnect();
	bufferingObserver = null;
}

/** Tracks the pointer while it is over the progress bar and forgets it once it leaves. */
function handlePointerMove(event: MouseEvent): void {
	const { target } = event;
	if (target instanceof Element && target.closest(progressBarContainerSelector)) {
		lastHoverPosition = { clientX: event.clientX, clientY: event.clientY };
	} else {
		lastHoverPosition = null;
	}
}

/**
 * A seek just landed. Re-dispatch once the current event has finished (timeout 0, so
 * YouTube's own `seeked` handlers have already run), then again when `buffering-mode`
 * clears, and once more just after the delayed hide that follows the clear.
 */
function handleSeeked(): void {
	if (!lastHoverPosition) return;
	clearPendingRedispatch();
	seekedTimer = setTimeout(() => {
		seekedTimer = null;
		redispatchHover();
	}, 0);
	const player = document.getElementById("movie_player");
	if (player?.classList.contains("buffering-mode")) {
		bufferingObserver = new MutationObserver(() => {
			if (player.classList.contains("buffering-mode")) return;
			bufferingObserver?.disconnect();
			bufferingObserver = null;
			redispatchHover();
			seekedTimer = setTimeout(() => {
				seekedTimer = null;
				if (!player.classList.contains("buffering-mode")) redispatchHover();
			}, BUFFERING_CLEAR_REDISPATCH_MS);
		});
		bufferingObserver.observe(player, { attributeFilter: ["class"], attributes: true });
	}
}

/**
 * Re-fires `mouseover` on the padding at the last hovered coordinates, but only if the pointer
 * is still actually over the bar (checked via `elementFromPoint`, so a stale position from
 * before the pointer left the window or the page scrolled cannot resurrect a preview).
 */
function redispatchHover(): void {
	if (!lastHoverPosition) return;
	const { clientX, clientY } = lastHoverPosition;
	const pointTarget = document.elementFromPoint(clientX, clientY);
	if (!(pointTarget instanceof Element) || !pointTarget.closest(progressBarContainerSelector)) {
		lastHoverPosition = null;
		return;
	}
	const padding = document.querySelector(progressBarPaddingSelector) ?? pointTarget;
	padding.dispatchEvent(
		new MouseEvent("mouseover", {
			bubbles: true,
			cancelable: true,
			clientX,
			clientY,
			view: window
		})
	);
}

function resetHoverState(): void {
	lastHoverPosition = null;
	clearPendingRedispatch();
}

export default createFeature({
	...metadata,
	onDisable: () => {
		// Listener removal is the disposer's job (registered in onEnable); only the tracked
		// hover position and pending re-dispatches reset here.
		resetHoverState();
	},
	onEnable: () => {
		registry.on(FEATURE_ID, "events", () => eventManager.removeEventListeners(FEATURE_ID));
		resetHoverState();
		eventManager.addEventListener(document, "mousemove", handlePointerMove, FEATURE_ID);
		// Capture on document: `seeked` does not bubble and YouTube swaps the video element
		// between videos, so this is the same vantage point as showControlsWhileScrubbing's
		// `play` listener.
		eventManager.addEventListener(document, "seeked", handleSeeked, FEATURE_ID, {
			capture: true
		});
	},
	onNavigate: () => {
		// The hover position and any armed re-dispatch belonged to the previous video's bar.
		resetHoverState();
	}
});
