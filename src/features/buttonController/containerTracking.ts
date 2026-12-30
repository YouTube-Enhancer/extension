import type { AllButtonNames, ButtonPlacement, FullscreenPlacement, Nullable } from "@/src/types";

import { createStyledElement } from "@/src/utils/dom/elements";
import { readinessSelectors, whenReady } from "@/src/utils/dom/readiness";
import { isNewYouTubeVideoLayout } from "@/src/utils/url";

import { insertInButtonOrder } from "./buttonOrder";
import {
	buttonContainerId,
	clearContainerNodes,
	getCachedContainer,
	setCachedContainer
} from "./buttonPlacementState";
import { isFullscreen, isInTheaterMode, placementTransition } from "./placementTransition";

const rightControlsContainerId = "yte-right-controls-container";

export function getEffectivePlacement(
	placement: ButtonPlacement,
	fullscreenPlacement: FullscreenPlacement
): ButtonPlacement {
	return isFullscreen() && fullscreenPlacement !== "same" ? fullscreenPlacement : placement;
}

let containerCreationInFlight: Nullable<Promise<Nullable<HTMLDivElement>>> = null;

export function getOrCreateButtonContainer(
	inTheaterMode: boolean
): Promise<Nullable<HTMLDivElement>> {
	const existing = document.getElementById(buttonContainerId) as Nullable<HTMLDivElement>;
	if (existing) {
		// A container stranded at the other mode's position (e.g. left in the
		// theater slot after exiting theater mode, centered on the full page
		// width) is re-homed instead of being blindly reused.
		placementTransition.ensureContainerPosition();
		return Promise.resolve(existing);
	}
	if (!containerCreationInFlight) {
		containerCreationInFlight = createButtonContainer(inTheaterMode).finally(() => {
			containerCreationInFlight = null;
		});
	}
	return containerCreationInFlight;
}

export function getOrCreateRightControlsContainer(): Nullable<HTMLDivElement> {
	// Probe synchronously: a stripped page has no controls and must not burn the
	// full wait budget; live pages render controls late, and callers defer.
	const rightControls = document.querySelector<HTMLDivElement>(
		readinessSelectors.playerControlsRight
	);
	if (!rightControls) return null;
	let container = rightControls.querySelector<HTMLDivElement>(`#${rightControlsContainerId}`);
	if (!container) {
		container = createStyledElement({
			elementId: rightControlsContainerId,
			elementType: "div",
			styles: { alignItems: "center", display: "flex" }
		});
		const leftSide = rightControls.querySelector<HTMLDivElement>(".ytp-right-controls-left");
		if (leftSide) leftSide.insertAdjacentElement("beforebegin", container);
		else rightControls.prepend(container);
	}
	return container;
}

export function getPlacementRoot(placement: ButtonPlacement) {
	// Synchronous probe: placement targets that have not rendered are handled by
	// the mutation-bus deferral in addButton, not by waiting inline.
	switch (placement) {
		case "below_player":
			return document.getElementById(buttonContainerId) as Nullable<HTMLDivElement>;
		case "feature_menu":
			return document.querySelector<HTMLDivElement>("#yte-feature-menu");
		case "player_controls_left":
			return document.querySelector<HTMLDivElement>(readinessSelectors.playerControlsLeft);
		case "player_controls_right":
			return document.querySelector<HTMLDivElement>(readinessSelectors.playerControlsRight);
	}
}

export function getPlacementSelector(placement: ButtonPlacement): string | undefined {
	if (placement === "below_player") {
		return isInTheaterMode()
			? isNewYouTubeVideoLayout()
				? "ytd-watch-grid"
				: "ytd-watch-flexy"
			: readinessSelectors.belowPlayerRoot;
	}
	if (placement === "feature_menu") return "#yte-feature-menu";
	if (placement === "player_controls_left") return readinessSelectors.playerControlsLeft;
	if (placement === "player_controls_right") return readinessSelectors.playerControlsRight;
	return undefined;
}

export function invalidateContainerCache() {
	clearContainerNodes();
}

/**
 * Inserts `button` into its placement target at the position the owning feature declared
 * (`buttonOrder`), not at whatever slot it happens to arrive in - see {@link insertInButtonOrder}.
 * `buttonName` is what resolves that declaration, so callers pass the button's own name.
 */
export async function placeButton(
	button: HTMLButtonElement,
	placement: Exclude<ButtonPlacement, "feature_menu">,
	buttonName: AllButtonNames
) {
	switch (placement) {
		case "below_player": {
			const inTheaterMode = isInTheaterMode();
			const container = await getOrCreateButtonContainer(inTheaterMode);
			if (!container) return;
			placementTransition.activateContainerTracking();
			const existingInContainer = container.querySelectorAll(`#${button.id}`);
			existingInContainer.forEach((b) => b.remove());
			if (!insertInButtonOrder(container, button, buttonName)) container.append(button);
			break;
		}
		case "player_controls_left": {
			let leftControls = getCachedContainer(placement) as HTMLDivElement | undefined;
			if (!leftControls) {
				leftControls =
					document.querySelector<HTMLDivElement>(readinessSelectors.playerControlsLeft) ??
					undefined;
				if (leftControls) setCachedContainer(placement, leftControls);
			}
			if (!leftControls) return;
			const existingInContainer = leftControls.querySelectorAll(`#${button.id}`);
			existingInContainer.forEach((b) => b.remove());
			const timeDisplay = leftControls.querySelector<HTMLDivElement>(".ytp-time-display");
			// With no feature button placed yet, anchor where the row has always started: in front of
			// the time display, or at the very start of the controls when a live player renders no
			// time display at all. Never drop the button silently.
			if (!insertInButtonOrder(leftControls, button, buttonName)) {
				if (timeDisplay) timeDisplay.insertAdjacentElement("beforebegin", button);
				else leftControls.prepend(button);
			}
			break;
		}
		case "player_controls_right": {
			const container = getOrCreateRightControlsContainer();
			if (!container) return;
			setCachedContainer(placement, container);
			const existingInContainer = container.querySelectorAll(`#${button.id}`);
			existingInContainer.forEach((b) => b.remove());
			if (!insertInButtonOrder(container, button, buttonName)) container.append(button);
			break;
		}
	}
}

/**
 * Re-arm the placement observers for a below-player container that survived an SPA navigation.
 *
 * Navigation stops them (`yt-navigate-start` → `placementTransition.deactivate`) and the only
 * re-arm path is `placeButton`, which a surviving container never reaches: its buttons resolve
 * as "unchanged" and the add is skipped. Without this call the observers stay dead for the rest
 * of the page session - a mini player exit never re-syncs the container geometry and a theater
 * toggle never re-homes the container (#1535). Called from `buttonPlacement.invalidateCache`,
 * the one invalidation path every navigation pass runs.
 */
export function resumeContainerTracking(): void {
	// Fullscreen tracking serves buttons everywhere, not just the container: re-arm before the
	// container check so a controls-only user keeps fullscreen relocation after navigation.
	if (lastFullscreenChange) startPlacementTracking(lastFullscreenChange);
	const container = document.getElementById(buttonContainerId);
	// An empty leftover (every below-player button moved elsewhere) has nothing to keep
	// aligned; `placeButton` arms tracking when the next below_player button lands.
	if (!container?.querySelector("button")) return;
	placementTransition.activateContainerTracking();
	placementTransition.ensureContainerPosition();
}

/**
 * The fullscreen callback `ButtonController` built. Kept so the navigation resume path can
 * re-arm fullscreen tracking without reaching into `ButtonController` for a fresh closure.
 */
let lastFullscreenChange: Nullable<() => void> = null;

export function startPlacementTracking(onFullscreenChange: () => void) {
	lastFullscreenChange = onFullscreenChange;
	if (!placementTransition.isFullscreenTrackingActive()) {
		placementTransition.activateFullscreenTracking(onFullscreenChange);
	}
}

export function stopPlacementTracking() {
	placementTransition.deactivate();
}

async function createButtonContainer(inTheaterMode: boolean): Promise<Nullable<HTMLDivElement>> {
	const container = createStyledElement({
		elementId: buttonContainerId,
		elementType: "div",
		styles: { display: "flex", height: "48px", justifyContent: "center" }
	});
	if (inTheaterMode) {
		const isNewLayout = isNewYouTubeVideoLayout();
		const parent = isNewLayout
			? document.querySelector<HTMLElement>("ytd-watch-grid")
			: document.querySelector<HTMLElement>("ytd-watch-flexy");
		if (!parent) return null;
		const columns = parent.querySelector("#columns");
		if (columns) {
			parent.insertBefore(container, columns);
			return container;
		}
		parent.append(container);
		return container;
	}
	const player = await whenReady("belowPlayerRoot");
	if (!player) return null;
	player.insertAdjacentElement("afterend", container);
	return container;
}
