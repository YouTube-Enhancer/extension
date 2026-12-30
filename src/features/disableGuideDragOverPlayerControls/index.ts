import type { Nullable } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";

import { metadata } from "./index.metadata";

/**
 * The guide drawer's own edge-swipe toggle. `tp-yt-app-drawer` is a Polymer custom element, so
 * its gesture properties are not in the standard DOM lib types.
 */
interface GuideDrawerElement extends HTMLElement {
	opened: boolean;
	swipeOpen: boolean;
}

type TimelineBand = {
	bottom: number;
	left: number;
	right: number;
	top: number;
};

/**
 * The value `swipeOpen` had when this feature took over the drawer, and the element it was read
 * from. Null while no drawer has been seen; the first pointer event after enable captures it,
 * so enabling with the drawer absent (or mid-navigation) is not an error and never guesses.
 */
let capturedSwipeOpen: Nullable<boolean> = null;
let managedDrawer: Nullable<GuideDrawerElement> = null;
/** True only while the current value differs because this feature set it. */
let appliedByUs = false;

function getGuideDrawer(): Nullable<GuideDrawerElement> {
	const drawer = document.querySelector<GuideDrawerElement>("tp-yt-app-drawer#guide");
	return drawer?.isConnected ? drawer : null;
}

/**
 * The hit area whose presses mean "scrub", as opposed to "open the guide": the progress bar,
 * its padding strip, and the scrubber knob unioned. The padding strip is about 16px tall where
 * the bar itself is 6px, and the knob stays grabbable at taller `seekbarHeight` values.
 */
function getTimelineBand(): Nullable<TimelineBand> {
	const bar = document.querySelector<HTMLElement>(".ytp-progress-bar");
	if (!bar) return null;
	let band = toBand(bar.getBoundingClientRect());
	const padding = document.querySelector<HTMLElement>(".ytp-progress-bar-padding");
	if (padding) band = unionBands(band, toBand(padding.getBoundingClientRect()));
	const scrubber = document.querySelector<HTMLElement>(".ytp-progress-bar .ytp-scrubber-container");
	if (scrubber) band = unionBands(band, toBand(scrubber.getBoundingClientRect()));
	return band;
}

function onPointerEvent(event: PointerEvent): void {
	updateSwipeForPoint(event.clientX, event.clientY);
}

function restoreSwipeOpen(): void {
	const drawer = managedDrawer?.isConnected ? managedDrawer : getGuideDrawer();
	if (drawer && capturedSwipeOpen !== null && appliedByUs) {
		drawer.swipeOpen = capturedSwipeOpen;
	}
	capturedSwipeOpen = null;
	managedDrawer = null;
	appliedByUs = false;
}

function toBand(rect: DOMRect): TimelineBand {
	return { bottom: rect.bottom, left: rect.left, right: rect.right, top: rect.top };
}

function unionBands(a: TimelineBand, b: TimelineBand): TimelineBand {
	return {
		bottom: Math.max(a.bottom, b.bottom),
		left: Math.min(a.left, b.left),
		right: Math.max(a.right, b.right),
		top: Math.min(a.top, b.top)
	};
}

function updateSwipeForPoint(clientX: number, clientY: number): void {
	const drawer = getGuideDrawer();
	if (!drawer) {
		managedDrawer = null;
		capturedSwipeOpen = null;
		appliedByUs = false;
		return;
	}
	if (drawer !== managedDrawer) {
		managedDrawer = drawer;
		capturedSwipeOpen = drawer.swipeOpen;
		appliedByUs = false;
	}
	const captured = capturedSwipeOpen ?? drawer.swipeOpen;
	const band = getTimelineBand();
	const overTimeline =
		band !== null &&
		clientX >= band.left &&
		clientX <= band.right &&
		clientY >= band.top &&
		clientY <= band.bottom;
	// An open drawer keeps the captured value so its own swipe-to-close is never interfered with.
	const desired = drawer.opened || !overTimeline ? captured : false;
	if (drawer.swipeOpen !== desired) {
		drawer.swipeOpen = desired;
		appliedByUs = desired !== captured;
	}
}

export default createFeature({
	...metadata,
	onDisable: () => {
		restoreSwipeOpen();
	},
	onEnable: () => {
		registry.on(metadata.id, "events", () => eventManager.removeEventListeners(metadata.id));
		capturedSwipeOpen = null;
		managedDrawer = null;
		appliedByUs = false;
		// Passive move tracking keeps the property correct before a press; the capture-phase
		// pointerdown recomputes from the press point itself, covering touch (no hover) and any
		// ordering where the drawer reads `swipeOpen` before a bubble-phase handler would run.
		eventManager.addEventListener(document, "pointermove", onPointerEvent, metadata.id, {
			passive: true
		});
		eventManager.addEventListener(document, "pointerdown", onPointerEvent, metadata.id, {
			capture: true,
			passive: true
		});
	},
	onNavigate: () => {
		if (managedDrawer && !managedDrawer.isConnected) {
			capturedSwipeOpen = null;
			managedDrawer = null;
			appliedByUs = false;
		}
	}
});
