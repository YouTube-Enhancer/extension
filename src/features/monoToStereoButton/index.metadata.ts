import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { buttonField, field } from "@/src/features/_registry/defineConfig";
import { buttonPlacements } from "@/src/types";

export const metadata = createFeatureMetadata({
	button: "monoToStereoButton",
	buttonOrder: 50,
	config: {
		button: { ...buttonField, placement: field(z.enum(buttonPlacements), "player_controls_left") },
		enableByDefault: field(z.boolean(), false)
	},
	dependencies: { includePages: ["watch", "live"] },
	id: "monoToStereoButton",
	loadPhase: 1,
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "monoToStereoButton.button.enabled",
					label: (t) =>
						t((tr) => tr.settings.sections.miscellaneous.settings.monoToStereoButton.enable.label),
					title: (t) =>
						t((tr) => tr.settings.sections.miscellaneous.settings.monoToStereoButton.enable.title)
				},
				{
					component: "checkbox",
					disabledReason: (t) =>
						t((tr) => tr.pages.options.extras.optionDisabled.singular, {
							OPTION: t(
								(tr) => tr.settings.sections.miscellaneous.settings.monoToStereoButton.enable.label
							)
						}),
					disabledWhen: [{ equals: false, setting: "monoToStereoButton.button.enabled" }],
					id: "monoToStereoButton.enableByDefault",
					label: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.monoToStereoButton.enableByDefault.label
						),
					parentSetting: {
						type: "singular",
						value: (tr) =>
							tr.settings.sections.miscellaneous.settings.monoToStereoButton.enable.label
					},
					title: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.monoToStereoButton.enableByDefault.title
						)
				}
			],
			section: "audio",
			type: "group"
		}
	]
});
