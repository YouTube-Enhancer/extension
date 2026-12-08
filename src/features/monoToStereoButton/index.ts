import type { configuration } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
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

/** Turns the conversion on for a video the option owns; a click on the button keeps its state. */
function applyDefault(config: MonoToStereoConfig): void {
	if (!config.enableByDefault || stateSource === "manual") return;
	if (!isMonoStereoEnabled()) enableMonoToStereo();
	stateSource = isMonoStereoEnabled() ? "default" : "none";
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
		lastEnableByDefault = config.enableByDefault;
		applyDefault(config);
		syncToggleUi();
	}
});
