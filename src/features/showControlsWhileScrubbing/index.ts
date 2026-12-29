import "./index.css";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { modifyElementClassList } from "@/src/utils/dom/classList";

import { metadata } from "./index.metadata";

const bodyClass = "yte-show-controls-while-scrubbing";
const keyboardClass = "yte-show-controls-while-scrubbing-keyboard";
/**
 * How long after the last seek key the chrome stays forced visible while playing (each press
 * re-arms it). While paused there is no timer: frame-by-frame inspection pauses longer than
 * any hold, so the session lasts until playback resumes (`play` removes the class).
 */
const KEYBOARD_VISIBLE_MS = 3000;

let keyboardTimer: null | ReturnType<typeof setTimeout> = null;

function clearKeyboardTimer(): void {
	if (keyboardTimer !== null) {
		clearTimeout(keyboardTimer);
		keyboardTimer = null;
	}
}

function handleKeyboardSeek(event: KeyboardEvent): void {
	if (event.ctrlKey || event.metaKey || event.altKey) return;
	const { target } = event;
	if (
		target instanceof Element &&
		target.closest("input, textarea, select, [contenteditable='true']")
	) {
		return;
	}
	const isSeekKey =
		event.key === "ArrowLeft" ||
		event.key === "ArrowRight" ||
		event.code === "KeyJ" ||
		event.code === "KeyL";
	if (!isSeekKey) return;
	modifyElementClassList("add", { className: keyboardClass, element: document.body });
	clearKeyboardTimer();
	const video = document.querySelector<HTMLVideoElement>("#movie_player video");
	if (!video?.paused) {
		keyboardTimer = setTimeout(removeKeyboardClass, KEYBOARD_VISIBLE_MS);
	}
}

function handlePlay(): void {
	clearKeyboardTimer();
	modifyElementClassList("remove", { className: keyboardClass, element: document.body });
}

function removeKeyboardClass(): void {
	keyboardTimer = null;
	modifyElementClassList("remove", { className: keyboardClass, element: document.body });
}

export default createFeature({
	...metadata,
	onDisable: () => {
		clearKeyboardTimer();
		modifyElementClassList("remove", { className: keyboardClass, element: document.body });
		modifyElementClassList("remove", { className: bodyClass, element: document.body });
	},
	onEnable: () => {
		registry.on(metadata.id, "events", () => eventManager.removeEventListeners(metadata.id));
		modifyElementClassList("add", { className: bodyClass, element: document.body });
		// Window capture, deliberately not document: capture descends window first, so this runs
		// before any document-level handler regardless of registration order - notably
		// customSeekDuration's document keydown, which calls stopImmediatePropagation and would
		// otherwise starve this listener in profiles where it registered first (#1534 follow-up).
		eventManager.addEventListener(window, "keydown", handleKeyboardSeek, metadata.id, {
			capture: true
		});
		// Play events do not bubble and YouTube swaps the video element between videos, so this
		// is capture on document (same reasoning as pauseUntilClick's play listener).
		eventManager.addEventListener(document, "play", handlePlay, metadata.id, { capture: true });
	},
	onNavigate: () => {
		clearKeyboardTimer();
		modifyElementClassList("remove", { className: keyboardClass, element: document.body });
	}
});
