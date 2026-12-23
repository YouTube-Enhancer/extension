import type { configuration } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import {
	addFeatureButton,
	updateFeatureButtonChecked,
	updateFeatureButtonTitle
} from "@/src/features/buttonController";
import { whenReady } from "@/src/utils/dom/readiness";

import { metadata } from "./index.metadata";
import { disableMonoToStereo, enableMonoToStereo, isMonoStereoEnabled } from "./utils";

type MonoToStereoConfig = configuration["monoToStereoButton"];

/**
 * Who put the conversion in its current state: the default option, a click on the button, or
 * nobody (a state carried over from the previous video). Navigation clears it, so each video
 * starts from the option again while a click keeps its own video to itself.
 */
let stateSource: "default" | "manual" | "none" = "none";
/** The option's value as of the last config this module saw, so checking the box can be told apart from any other config write. */
let lastEnableByDefault = false;

/**
 * Turns the conversion on for a video the option owns; a click on the button keeps its state.
 * The engine can be missing even after the player rendered (the `<video>` lands later, e.g. a
 * player rebuild after SPA navigation), so the enable goes through the retry seam instead of
 * one shot: `stateSource` follows the retry's outcome, and a budget that expires with no
 * engine leaves it `"none"` exactly as the one-shot did.
 */
function applyDefault(config: MonoToStereoConfig): void {
	if (!config.enableByDefault || stateSource === "manual") return;
	if (isMonoStereoEnabled()) {
		stateSource = "default";
		return;
	}
	void registry
		.playerRetry(metadata.id, [makeEnableTask()], ["enableByDefault"], {
			interval: 500,
			maxAttempts: 20,
			waitForLoaded: true
		})
		.then(settleDefaultEnable);
}

/**
 * The default enable as a retry task: returns true once the graph is on - whether this attempt
 * wired it or the engine reported it already wired - and false while there is no engine to
 * wire, which is what keeps `registry.playerRetry` ticking. `enableMonoToStereo` is safe to run
 * repeatedly because of its `engine.monoEnabled` guard (the `if (!engine || engine.monoEnabled)
 * return;` in `enableMonoToStereo`, src/features/monoToStereoButton/utils.ts), so every attempt
 * after the first is a no-op once the graph exists. A click that owns the state, or an option
 * switched off mid-flight, reports done instead, so the seam stops rather than re-asserting the
 * default over them (the manual path stays plan 036's territory).
 */
function makeEnableTask(): () => boolean {
	return () => {
		if (stateSource === "manual" || !lastEnableByDefault) return true;
		enableMonoToStereo();
		return isMonoStereoEnabled();
	};
}

/**
 * Applies the retry's outcome to the bookkeeping once the budget settles (or gives up): the
 * conversion on means the default owns the video, otherwise nothing does - `"none"`, as the
 * one-shot recorded. The button is re-synced because the enable is no longer synchronous, so
 * a conversion that lands after the button's birth has to catch it up. A click that landed
 * meanwhile keeps its claim and an option switched off mid-flight withdrew the default's;
 * neither is overwritten here.
 */
function settleDefaultEnable(): void {
	if (stateSource === "manual" || !lastEnableByDefault) return;
	stateSource = isMonoStereoEnabled() ? "default" : "none";
	syncToggleUi();
}

/** Brings the button, or the feature-menu item, in step with the conversion state. */
function syncToggleUi(): void {
	const enabled = isMonoStereoEnabled();
	updateFeatureButtonChecked("monoToStereoButton", enabled);
	updateFeatureButtonTitle(
		"monoToStereoButton",
		window.i18nextInstance.t(
			(t) => t.pages.content.features.monoToStereoButton.button.toggle[enabled ? "on" : "off"]
		)
	);
}

export default createFeature({
	...metadata,
	buttons: [
		{
			add: async (config) => {
				const {
					button: { fullscreenPlacement, placement },
					enableByDefault
				} = config;
				lastEnableByDefault = enableByDefault;
				/**
				 * The conversion binds to the page's <video>, so on a load where the player has not
				 * rendered yet the wait is what lets the button be born in the state the option asks
				 * for instead of flickering on a beat later.
				 */
				if (enableByDefault && stateSource !== "manual" && !isMonoStereoEnabled()) {
					await whenReady("pagePlayer");
				}
				applyDefault(config);
				await addFeatureButton({
					buttonName: "monoToStereoButton",
					fullscreenPlacement,
					initialChecked: isMonoStereoEnabled(),
					isToggle: true,
					label:
						placement === "feature_menu"
							? window.i18nextInstance.t(
									(t) => t.pages.content.features.monoToStereoButton.button.label
								)
							: window.i18nextInstance.t(
									(t) =>
										t.pages.content.features.monoToStereoButton.button.toggle[
											isMonoStereoEnabled() ? "on" : "off"
										]
								),
					labelResolver: () => {
						const enabled = isMonoStereoEnabled();
						return placement === "feature_menu"
							? window.i18nextInstance.t(
									(t) => t.pages.content.features.monoToStereoButton.button.label
								)
							: window.i18nextInstance.t(
									(t) =>
										t.pages.content.features.monoToStereoButton.button.toggle[
											enabled ? "on" : "off"
										]
								);
					},
					listener: (checked) => {
						// The click owns the state from here: the default stops touching it until the next video.
						stateSource = "manual";
						if (checked) enableMonoToStereo();
						else disableMonoToStereo();

						updateFeatureButtonTitle(
							"monoToStereoButton",
							window.i18nextInstance.t(
								(t) =>
									t.pages.content.features.monoToStereoButton.button.toggle[
										isMonoStereoEnabled() ? "on" : "off"
									]
							)
						);
					},
					placement
				});
			},
			name: "monoToStereoButton"
		}
	],
	onConfigChange: (config) => {
		const wasDefaultOn = lastEnableByDefault;
		lastEnableByDefault = config.enableByDefault;
		if (!config.button.enabled) {
			/**
			 * The feature is off: a conversion the default put there has no button left to control
			 * it, while one the user turned on by hand stays theirs, as it always has.
			 */
			if (stateSource === "default") disableMonoToStereo();
			stateSource = "none";
			return;
		}
		if (config.enableByDefault && !wasDefaultOn) {
			// Checking the box is an explicit request, so it takes the state over from this video.
			stateSource = "none";
		}
		const wasEnabled = isMonoStereoEnabled();
		applyDefault(config);
		if (!config.enableByDefault && stateSource === "default" && wasEnabled) {
			// The box is off and nothing else owns the state: the default is what put it there.
			disableMonoToStereo();
			stateSource = "none";
		}
		if (wasEnabled !== isMonoStereoEnabled()) syncToggleUi();
	},
	onNavigate: (config) => {
		// A new video starts from the option's default; the previous video's click does not carry over.
		stateSource = "none";
		/**
		 * SUSPECT (probe 2026-12-23T03:45:55Z): the probe confirmed YouTube reuses the same
		 * `<video>` element across both navigation legs (watch -> related watch, watch -> home ->
		 * watch) with the mono graph carried over, so the bookkeeping reset above could not undo a
		 * manual "on" - the next video inherited the conversion. Plan 036 Branch A (per-video
		 * semantics): the explicit disable makes every video start clean, and with "enable by
		 * default" on, `applyDefault` re-enables right after, so a manual turn-off still lasts
		 * exactly until the video changes. The guard below exists because `disableMonoToStereo`
		 * reads the engine through `getAudioEngine`, which also BUILDS the unity-gain passthrough
		 * engine on a page that never wired one: a fresh AudioContext on a document without user
		 * activation can start suspended (Chrome's autoplay policy) and would silence a media
		 * element routed through it, so the disable runs only when a conversion is actually on to
		 * undo - with no engine there is nothing to clean up anyway.
		 */
		if (window.engine?.monoEnabled) disableMonoToStereo();
		lastEnableByDefault = config.enableByDefault;
		applyDefault(config);
		syncToggleUi();
	}
});
