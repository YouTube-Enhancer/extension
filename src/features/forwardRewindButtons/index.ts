import { Measure, seconds } from "safe-units";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { featureConfigManager } from "@/src/features/_registry/featureConfigManager";
import {
	addFeatureButton,
	getFeatureButton,
	removeFeatureButton,
	updateFeatureButtonTitle
} from "@/src/features/buttonController";
import { whenReady } from "@/src/utils/dom/readiness";

import { metadata } from "./index.metadata";

const speedButtonListener = async (direction: "backward" | "forward") => {
	const { time } = featureConfigManager.getLastOr("forwardRewindButtons", metadata.defaults);
	// Get the player element
	const playerContainer = await whenReady("pagePlayer");
	// If player element is not available, return
	if (!playerContainer) return;
	if (!playerContainer.seekTo) return;
	const currentTime = await playerContainer.getCurrentTime();
	await playerContainer.seekTo(currentTime + time * (direction === "forward" ? 1 : -1), true);
};
export default createFeature({
	...metadata,
	buttons: [
		{
			add: async ({ button: { fullscreenPlacement, placement }, time }) => {
				const playerContainer = await whenReady("pagePlayer");
				if (!playerContainer) return;
				const playerVideoData = await playerContainer.getVideoData();
				if (playerVideoData.isLive) return;
				await addFeatureButton({
					buttonName: "rewindButton",
					fullscreenPlacement,
					label: window.i18nextInstance.t(
						(translations) =>
							translations.pages.content.features.forwardRewindButtons.buttons.rewindButton.label,
						{
							TIME: Measure.of(time, seconds).toString()
						}
					),
					labelResolver: () =>
						window.i18nextInstance.t(
							(translations) =>
								translations.pages.content.features.forwardRewindButtons.buttons.rewindButton.label,
							{
								TIME: Measure.of(time, seconds).toString()
							}
						),
					listener: () => void speedButtonListener("backward"),
					placement
				});
			},
			name: "rewindButton",
			remove: (placement) => {
				/**
				 * Remove only this button's listeners. The feature's other button may already have been re-added,
				 * with fresh listeners registered under the same feature name.
				 */
				const button = getFeatureButton("rewindButton");
				removeFeatureButton("rewindButton", placement);
				if (button) eventManager.removeEventListenersForTarget(button, "forwardRewindButtons");
			}
		},
		{
			add: async ({ button: { fullscreenPlacement, placement }, time }) => {
				// Get the player element
				const playerContainer = await whenReady("pagePlayer");
				// If player element is not available, return
				if (!playerContainer) return;
				const playerVideoData = await playerContainer.getVideoData();
				// If the video is live return
				if (playerVideoData.isLive) return;
				await addFeatureButton({
					buttonName: "forwardButton",
					fullscreenPlacement,
					label: window.i18nextInstance.t(
						(translations) =>
							translations.pages.content.features.forwardRewindButtons.buttons.forwardButton.label,
						{
							TIME: Measure.of(time, seconds).toString()
						}
					),
					labelResolver: () =>
						window.i18nextInstance.t(
							(translations) =>
								translations.pages.content.features.forwardRewindButtons.buttons.forwardButton
									.label,
							{
								TIME: Measure.of(time, seconds).toString()
							}
						),
					listener: () => void speedButtonListener("forward"),
					placement
				});
			},
			name: "forwardButton",
			remove: (placement) => {
				/**
				 * Remove only this button's listeners. The feature's other button may already have been re-added,
				 * with fresh listeners registered under the same feature name.
				 */
				const button = getFeatureButton("forwardButton");
				removeFeatureButton("forwardButton", placement);
				if (button) eventManager.removeEventListenersForTarget(button, "forwardRewindButtons");
			}
		}
	],
	onConfigChange: ({ time }) => {
		updateFeatureButtonTitle(
			"forwardButton",
			window.i18nextInstance.t(
				(translations) =>
					translations.pages.content.features.forwardRewindButtons.buttons.forwardButton.label,
				{
					TIME: Measure.of(time, seconds).toString()
				}
			)
		);
		updateFeatureButtonTitle(
			"rewindButton",
			window.i18nextInstance.t(
				(translations) =>
					translations.pages.content.features.forwardRewindButtons.buttons.rewindButton.label,
				{
					TIME: Measure.of(time, seconds).toString()
				}
			)
		);
	}
});
