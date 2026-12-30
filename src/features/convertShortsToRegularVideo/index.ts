import type { Nullable } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";

import { metadata } from "./index.metadata";
import { convertShortsUrl, redirectIfShorts } from "./utils";

/**
 * Click layer: claimed Shorts clicks never reach YouTube's router.
 *
 * Why not navigate through the router instead? Href mutation is ignored by the router (probed
 * 2026-12-29 from both window-capture and documentElement-capture), and dispatching a
 * `yt-navigate` watch endpoint on `ytd-app` — even the shelf lockup's own watch command with its
 * playerParams — intermittently produced a playback error on the first converted play and stale
 * previous-Short media on later conversions in Firefox (user recordings, 2026-12-29): the
 * dispatched endpoint lacks the watch-navigation params a genuine click carries, and the reused
 * SPA player races its media load. A full `location.assign` to the watch URL takes the same
 * fresh-load path as the landing redirect below, which loads deterministically. The click is
 * claimed at window capture on pointerdown (earliest point in the propagation path, and the load
 * starts without waiting for click), with a click listener as backstop in case pointerdown was
 * missed. Only plain left clicks are claimed: modified and middle clicks keep their native
 * new-tab/window semantics.
 */
let claimedNavigation = false;

function armClickLayer(): void {
	claimedNavigation = false;
	eventManager.addEventListener(window, "pointerdown", claimShortsClick, metadata.id, {
		capture: true
	});
	eventManager.addEventListener(window, "click", claimShortsClick, metadata.id, {
		capture: true
	});
}

function claimShortsClick(event: MouseEvent | PointerEvent): void {
	if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
		return;
	const target = event.target as Nullable<Element>;
	const anchor = target?.closest?.("a[href]") as Nullable<HTMLAnchorElement>;
	if (!anchor) return;
	let url: URL;
	try {
		url = new URL(anchor.href);
	} catch {
		return;
	}
	const converted = convertShortsUrl(url);
	if (!converted) return;
	// Block before the claimed check: the pointerdown assign starts the load, but the follow-up
	// click must still never reach YouTube's router, or its Shorts navigation races the reload
	// (competing loads produced playback errors and stale previous media on Firefox).
	event.preventDefault();
	event.stopPropagation();
	if (claimedNavigation) return;
	claimedNavigation = true;
	window.location.assign(converted);
}

export default createFeature({
	...metadata,
	onDisable: () => {
		// No-op beyond the events disposer (registered in onEnable, runs after this): the feature
		// changes no DOM or classes, it only redirects Shorts URLs and converts Shorts clicks, so
		// there is nothing to tear down on the page it leaves behind.
	},
	onEnable: () => {
		registry.on(metadata.id, "events", () => eventManager.removeEventListeners(metadata.id));
		// Landing backstop first: a Shorts URL reached by typing, bookmark, or a router navigation
		// the click layer never saw (e.g. the Shorts player's own next/prev controls) still converts.
		redirectIfShorts();
		armClickLayer();
	},
	onNavigate: () => {
		eventManager.removeEventListeners(metadata.id);
		// In-page navigations land on Shorts URLs the same way full loads do, so re-run the redirect
		// check, then re-arm the click layer for the new page (removing first keeps the re-arm from
		// double-registering the same listener tuples).
		redirectIfShorts();
		armClickLayer();
	}
});
