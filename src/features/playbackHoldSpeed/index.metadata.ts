import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		holdSpeed: field(z.number(), 2)
	},
	dependencies: { includePages: ["watch", "shorts"] },
	id: "playbackHoldSpeed",
	loadPhase: 1,
	sectionTitle: (t) => t((tr) => tr.settings.sections.playback.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "playbackHoldSpeed.enabled",
					label: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.playbackHoldSpeed.enable.label),
					title: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.playbackHoldSpeed.enable.title)
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "playbackHoldSpeed.enabled" }],
					id: "playbackHoldSpeed.holdSpeed",
					label: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.playbackHoldSpeed.holdSpeed.label),
					max: 4,
					min: 0.25,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.playerSpeed.settings.playbackHoldSpeed.enable.label
					},
					step: 0.25,
					title: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.playbackHoldSpeed.holdSpeed.title)
				}
			],
			section: "playback",
			type: "group"
		}
	]
});
