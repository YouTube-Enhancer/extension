import type { Nullable } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";

import { metadata } from "./index.metadata";

/**
 * Returns the player element the event landed on, or null when the event is outside the player or
 * over a surface that must not be captured (controls chrome, end screens). Copied from
 * playbackSpeedBoostGesture's getPlayerTarget filter logic (locally, per the no cross-feature
 * internals rule) and narrowed to #movie_player.
 */
function getPlayerTarget(event: MouseEvent): Nullable<Element> {
	const { target } = event;
	if (!(target instanceof Element)) return null;
	if (!Element.prototype.closest.call(target, "#movie_player")) return null;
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
 * Swallows a double-click on the video surface so YouTube never enters fullscreen from it.
 *
 * Probe finding (Playwright harness against a real watch page, 2026-12-29): YouTube toggles
 * fullscreen on the `dblclick` event itself, not on the second click/mousedown (click detail===2
 * or mousedown detail===2). Document-capture swallowing of `dblclick` alone prevented entry;
 * swallowing click/mousedown detail===2 alone did not. Listeners registered on #movie_player
 * never fired during the probe (the player swallows per-element registrations), while
 * document/window capture and bubble listeners saw every event, so this binds at document capture.
 * The first click of the pair is deliberately not held: single-click play/pause still toggles, and
 * the pair's net pause effect is a toggle there and back.
 */
function handleDoubleClick(event: MouseEvent) {
	if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
		return;
	if (!getPlayerTarget(event)) return;
	// Only swallow entry: double-click-to-exit while already fullscreen must still work, so a page
	// that is fullscreen by either signal (the API element or YouTube's ytd-app attribute) passes through.
	if (document.fullscreenElement) return;
	if (document.querySelector("ytd-app")?.hasAttribute("fullscreen")) return;
	event.preventDefault();
	event.stopPropagation();
	event.stopImmediatePropagation();
}

export default createFeature({
	...metadata,
	onDisable: () => {
		// No state or DOM to tear down; listener removal is owned by the disposer registered in
		// onEnable, so it also runs when onDisable is skipped on page teardown.
	},
	onEnable: () => {
		eventManager.addEventListener(document, "dblclick", handleDoubleClick, metadata.id, {
			capture: true
		});
		registry.on(metadata.id, "events", () => eventManager.removeEventListeners(metadata.id));
	}
});
