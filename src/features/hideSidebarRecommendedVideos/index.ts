import type { Nullable } from "@/src/types";

import "./index.css";

import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { isInTheaterMode } from "@/src/features/buttonController/placementTransition";
import { modifyElementClassList } from "@/src/utils/dom/classList";

import { metadata } from "./index.metadata";

// Spacing between size-button clicks, handed to the retry seam rather than hand-rolled:
// attempts are spaced at least this far apart, so a toggle YouTube is still applying is not
// toggled straight back.
const CLICK_INTERVAL = 1000;
let expansionActive = false;
/**
 * Theater state captured when this feature first expanded the player. Null while inactive, so
 * the first expansion on a page owns the value and a retry (which re-enters after the flip has
 * landed) never rewrites it to "theater" - that would make the restore click theater back on.
 */
let theaterBeforeExpansion: Nullable<boolean> = null;

/**
 * Automatic theater mode owns the size button while it is enabled: expansion stays dormant
 * (no clicks, no restore) so the two never fight - that feature expands the player instead.
 * With it off, this feature's option takes over again on the next lifecycle event; until
 * then the guarded CSS reclaim above is all that applies, which is the centred layout.
 */
function automaticTheaterOwnsExpansion(): boolean {
	return registry.isFeatureEnabled("automaticTheaterMode");
}

function clickSizeButton(): boolean {
	const sizeButton = document.querySelector<HTMLButtonElement>("button.ytp-size-button");
	if (!sizeButton) return false;
	sizeButton.click();
	return true;
}

function makeTheaterTask(desired: boolean): () => boolean {
	return () => {
		// A click is not proof of success: only reading the desired mode ends the attempt, so a
		// later attempt clicks again once the player has settled.
		if (isInTheaterMode() === desired) return true;
		clickSizeButton();
		return false;
	};
}

/**
 * Expansion is theater mode, clicked by this feature itself. The maximize feature's sticky
 * 100vw layout is deliberately not reused: in Gecko it pushed the player off the page
 * (#1229), while theater is YouTube's native full-width layout.
 */
function startExpansion(): void {
	if (automaticTheaterOwnsExpansion()) return;
	if (!expansionActive) theaterBeforeExpansion = isInTheaterMode();
	expansionActive = true;
	void registry.playerRetry(metadata.id, [makeTheaterTask(true)], ["enableTheater"], {
		interval: 300,
		maxAttempts: 20,
		minIntervalBetweenAttempts: CLICK_INTERVAL,
		waitForLoaded: false
	});
}

function stopExpansion(): void {
	if (!expansionActive) return;
	expansionActive = false;
	const desired = theaterBeforeExpansion ?? false;
	theaterBeforeExpansion = null;
	// Automatic theater mode owns the button now: restoring would click its theater off.
	if (automaticTheaterOwnsExpansion()) return;
	void registry.playerRetry(
		metadata.id,
		[makeTheaterTask(desired)],
		[desired ? "enableTheater" : "disableTheater"],
		{
			interval: 300,
			maxAttempts: 20,
			minIntervalBetweenAttempts: CLICK_INTERVAL,
			waitForLoaded: false
		}
	);
}

export default createFeature({
	...metadata,
	onConfigChange: (config) => {
		if (config.expandPlayer) {
			startExpansion();
		} else {
			stopExpansion();
		}
	},
	onDisable: () => {
		modifyElementClassList("remove", {
			className: "yte-hide-sidebar-recommended-videos",
			element: document.body
		});
		stopExpansion();
	},
	onEnable: (config) => {
		modifyElementClassList("add", {
			className: "yte-hide-sidebar-recommended-videos",
			element: document.body
		});
		if (config.expandPlayer) startExpansion();
	},
	onNavigate: (config) => {
		if (config.expandPlayer) startExpansion();
	}
});
