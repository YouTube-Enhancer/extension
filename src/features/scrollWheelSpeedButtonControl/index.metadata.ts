import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		step: field(z.number(), 0.25)
	},
	// The buttons this feature hovers are playbackSpeedButtons' (watch-only), so its page gate is
	// this feature's page gate: on any other page there is nothing to wheel over.
	dependencies: { includePages: ["watch"] },
	id: "scrollWheelSpeedButtonControl",
	loadPhase: 1,
	sectionTitle: (t) => t((tr) => tr.settings.sections.playback.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "scrollWheelSpeedButtonControl.enabled",
					label: (t) => t((tr) => tr.settings.sections.scrollWheelSpeedButtonControl.enable.label),
					title: (t) => t((tr) => tr.settings.sections.scrollWheelSpeedButtonControl.enable.title)
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "scrollWheelSpeedButtonControl.enabled" }],
					id: "scrollWheelSpeedButtonControl.step",
					label: (t) =>
						t(
							(tr) =>
								tr.settings.sections.scrollWheelSpeedButtonControl.settings.adjustmentSteps.label
						),
					max: 1,
					min: 0.05,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.scrollWheelSpeedButtonControl.enable.label
					},
					step: 0.05,
					title: (t) =>
						t(
							(tr) =>
								tr.settings.sections.scrollWheelSpeedButtonControl.settings.adjustmentSteps.title
						)
				}
			],
			section: "playback",
			type: "group"
		}
	]
});
