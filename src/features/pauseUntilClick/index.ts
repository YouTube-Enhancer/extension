import type { Nullable } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { browserColorLog } from "@/src/utils/logging";

import { metadata } from "./index.metadata";

const FEATURE_ID = "pauseUntilClick";

/**
 * #528 / #1222: nothing inside the player plays until the user has clicked play, and that
 * approval starts over for every newly loaded video.
 *
 * The window this closes is small and concrete. Probed live in the test profile: a watch-page
 * video autoplays about 3.5 s after the player is ready, unmuted (paused=true through
 * t=3000ms, paused=false at t=3500ms and playing from there), so "loaded" turns into
 * "playing" on its own unless something intervenes. This feature is that something.
 *
 * Why the listeners live on `document` (the `play` one in the capture phase):
 * - The `play` event originates from YouTube's own document-level handler
 *   (`HTMLDocument.<anonymous>` in the stack, probed) and it does not bubble, so a document
 *   capture listener is the one vantage point that sees every play before YouTube's handlers
 *   run: content autoplay, ads (they play in the same `#movie_player` video element as
 *   content), and the next video after an SPA navigation.
 * - YouTube replaces the video element across navigations while the document survives, so an
 *   element-scoped listener would silently die with the element it was attached to. Staying on
 *   the document also leaves eventManager one stable callback to de-duplicate across
 *   re-attaches (the same reasoning pauseBackgroundPlayers documents for its listener).
 *
 * Why the gestures are scoped to `#movie_player`: only a gesture in the player means "start
 * playback for me". Clicks elsewhere on the page (a comment, a recommendation, the settings
 * menu) must not release the pause, or the first stray click would start video the user never
 * asked for. The keyboard toggle is the deliberate exception: `k` and space are YouTube's play
 * shortcuts wherever focus sits, so they approve too. The target check only keeps them out of
 * text fields, where a space has to stay a space.
 */
let approved = false;

/** A pointer gesture inside the player (click covers keyboard-activated buttons too) approves. */
function approvePlayerGesture(event: Event): void {
	if (isInsidePlayer(event.target)) approved = true;
}

function isInsidePlayer(target: Nullable<EventTarget>): boolean {
	return target instanceof Element && target.closest("#movie_player") !== null;
}

/**
 * Capture-phase `play` handler: pause anything unapproved. Pausing from inside the play event
 * stops the playback before it is audible; probed on the preview feature (disableVideoPreviews),
 * YouTube does not retry `play()` against the pause, so this cannot turn into a loop.
 */
function pauseUnapprovedPlay(event: Event): void {
	if (approved) return;
	const { target } = event;
	if (target instanceof HTMLVideoElement && isInsidePlayer(target)) target.pause();
}

const PLAY_TOGGLE_KEYS = new Set([" ", "k", "K"]);

/** YouTube's play toggles approve wherever focus sits, except while the user is typing. */
function approveKeyboardGesture(event: KeyboardEvent): void {
	if (!PLAY_TOGGLE_KEYS.has(event.key)) return;
	const { target } = event;
	if (target instanceof HTMLElement) {
		const { tagName } = target;
		if (tagName === "INPUT" || tagName === "TEXTAREA" || target.isContentEditable) return;
	}
	approved = true;
}

export default createFeature({
	...metadata,
	onDisable: () => {
		// Listener removal is the disposer's job (registered in onEnable); only the approval
		// state resets here, so a later enable never inherits this video's click.
		approved = false;
		browserColorLog("Disabling pauseUntilClick", "FgMagenta");
	},
	onEnable: () => {
		/**
		 * Registered first: disposers run after onDisable - and on the light page-teardown path
		 * that skips onDisable - which is exactly where listener removal belongs (AGENTS.md,
		 * Feature Teardown).
		 */
		registry.on(FEATURE_ID, "events", () => eventManager.removeEventListeners(FEATURE_ID));
		// The state means "a player gesture happened since enable or the last navigation", so
		// every enable starts unapproved. That also covers a re-enable reached through the
		// teardown path that skipped onDisable and left the previous video's approval behind.
		approved = false;
		browserColorLog("Enabling pauseUntilClick", "FgMagenta");
		// Capture on document: the play event does not bubble and YouTube swaps the video
		// element between videos. See the WHY block above.
		eventManager.addEventListener(document, "play", pauseUnapprovedPlay, FEATURE_ID, {
			capture: true
		});
		eventManager.addEventListener(document, "pointerdown", approvePlayerGesture, FEATURE_ID);
		eventManager.addEventListener(document, "click", approvePlayerGesture, FEATURE_ID);
		eventManager.addEventListener(document, "keydown", approveKeyboardGesture, FEATURE_ID);
		// Enabling while a video is already playing: the ~3.5 s autoplay can land before the
		// config write is acknowledged, and a listener only sees plays that start afterwards.
		const video = document.querySelector<HTMLVideoElement>("#movie_player .html5-main-video");
		if (video && !approved && !video.paused) video.pause();
	},
	onNavigate: () => {
		// Every newly loaded video starts over unapproved (#1222): the approval belonged to the
		// video that was playing, not to the one loading now. On an SPA navigation the document
		// (and with it these listeners) survives, so dropping the flag is enough - the next
		// `play` is caught by a listener that outlived the navigation, and a full document load
		// re-attaches the same listeners through onEnable before the autoplay window opens.
		approved = false;
	}
});
