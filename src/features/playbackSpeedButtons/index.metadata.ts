import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { buttonField, field } from "@/src/features/_registry/defineConfig";
import { buttonPlacements, youtubePlayerSpeedStep } from "@/src/types";

export const metadata = createFeatureMetadata({
	button: [
		"decreasePlaybackSpeedButton",
		"resetPlaybackSpeedButton",
		"increasePlaybackSpeedButton"
	],
	buttonOrder: 20,
	config: {
		button: { ...buttonField, placement: field(z.enum(buttonPlacements), "player_controls_left") },
		resetButton: { enabled: field(z.boolean(), true) },
		speed: field(z.number(), 0.25)
	},
	dependencies: { includePages: ["watch"] },
	id: "playbackSpeedButtons",
	loadPhase: 1,
	settings: [
		{
			component: "checkbox",
			id: "playbackSpeedButtons.button.enabled",
			label: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.buttons.label),
			section: "playback",
			title: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.buttons.title)
		},
		{
			component: "checkbox",
			disabledWhen: [{ equals: false, setting: "playbackSpeedButtons.button.enabled" }],
			id: "playbackSpeedButtons.resetButton.enabled",
			label: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.buttons.resetButton.label),
			parentSetting: {
				type: "singular",
				value: (tr) => tr.settings.sections.playerSpeed.settings.buttons.label
			},
			section: "playback",
			title: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.buttons.resetButton.title)
		},
		{
			component: "number",
			disabledWhen: [{ equals: false, setting: "playbackSpeedButtons.button.enabled" }],
			id: "playbackSpeedButtons.speed",
			label: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.buttons.select.label),
			max: 1,
			min: youtubePlayerSpeedStep,
			parentSetting: {
				type: "singular",
				value: (tr) => tr.settings.sections.playerSpeed.settings.buttons.label
			},
			section: "playback",
			step: youtubePlayerSpeedStep,
			title: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.buttons.select.title)
		}
	],
	// The reset button's shouldRender reads config only (resetButton.enabled), so gate flips are
	// terminal for placement: config writes re-run the pass themselves and no timer can change them.
	shouldRenderGateKind: "config"
});
