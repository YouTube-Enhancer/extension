import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { buttonField, field } from "@/src/features/_registry/defineConfig";
import { buttonPlacements, youtubePlayerSpeedStep } from "@/src/types";

export const metadata = createFeatureMetadata({
	button: ["decreasePlaybackSpeedButton", "increasePlaybackSpeedButton"],
	buttonOrder: 20,
	config: {
		button: { ...buttonField, placement: field(z.enum(buttonPlacements), "player_controls_left") },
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
	]
});
