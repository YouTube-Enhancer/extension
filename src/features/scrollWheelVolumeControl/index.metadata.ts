import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";
import { modifierKeys } from "@/src/types";

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		holdModifierKey: field(z.boolean(), false),
		holdRightClick: field(z.boolean(), false),
		modifierKey: field(z.enum(modifierKeys), "ctrlKey"),
		steps: field(z.number(), 5)
	},
	dependencies: { includePages: ["watch", "live", "shorts"] },
	id: "scrollWheelVolumeControl",
	loadPhase: 0,
	sectionTitle: (t) => t((tr) => tr.settings.sections.audio.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					// A bare-scroll speed control and a bare-scroll volume control would fight over the same
					// wheel gesture, so one of them has to keep requiring its modifier key.
					disabledReason: (t) =>
						t((tr) => tr.pages.options.notifications.error.scrollWheelConflict.noModifier),
					disabledWhen: [
						{
							equals: false,
							feature: "scrollWheelSpeedControl",
							setting: "scrollWheelSpeedControl.holdModifierKey"
						}
					],
					id: "scrollWheelVolumeControl.enabled",
					label: (t) => t((tr) => tr.settings.sections.scrollWheelVolumeControl.enable.label),
					title: (t) => t((tr) => tr.settings.sections.scrollWheelVolumeControl.enable.title)
				},
				{
					component: "checkbox",
					disabledWhen: [{ equals: false, setting: "scrollWheelVolumeControl.enabled" }],
					id: "scrollWheelVolumeControl.holdRightClick",
					label: (t) =>
						t((tr) => tr.settings.sections.scrollWheelVolumeControl.settings.holdRightClick.label),
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.scrollWheelVolumeControl.enable.label
					},
					title: (t) =>
						t((tr) => tr.settings.sections.scrollWheelVolumeControl.settings.holdRightClick.title)
				},
				{
					component: "checkbox",
					disabledWhen: [{ equals: false, setting: "scrollWheelVolumeControl.enabled" }],
					id: "scrollWheelVolumeControl.holdModifierKey",
					label: (t) =>
						t((tr) => tr.settings.sections.scrollWheelVolumeControl.settings.holdModifierKey.label),
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.scrollWheelVolumeControl.enable.label
					},
					title: (t) =>
						t((tr) => tr.settings.sections.scrollWheelVolumeControl.settings.holdModifierKey.title)
				},
				{
					component: "select",
					disabledWhen: [{ equals: false, setting: "scrollWheelVolumeControl.holdModifierKey" }],
					id: "scrollWheelVolumeControl.modifierKey",
					label: (t) =>
						t(
							(tr) =>
								tr.settings.sections.scrollWheelVolumeControl.settings.holdModifierKey.select.label
						),
					optionsFrom: () =>
						modifierKeys.map((key) => ({
							label: (t) =>
								t((tr) => tr.settings.sections.scrollWheelVolumeControl.extras.optionLabel, {
									KEY: t((tr) => tr.pages.options.extras.modifierKeys[key])
								}),
							value: key
						})),
					parentSetting: ({ enabled, holdModifierKey }) =>
						enabled && !holdModifierKey
							? {
									type: "singular",
									value: (tr) =>
										tr.settings.sections.scrollWheelVolumeControl.settings.holdModifierKey.label
								}
							: {
									type: "singular",
									value: (tr) => tr.settings.sections.scrollWheelVolumeControl.enable.label
								},
					title: (t) =>
						t(
							(tr) =>
								tr.settings.sections.scrollWheelVolumeControl.settings.holdModifierKey.select.title
						)
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "scrollWheelVolumeControl.enabled" }],
					id: "scrollWheelVolumeControl.steps",
					label: (t) =>
						t((tr) => tr.settings.sections.scrollWheelVolumeControl.settings.adjustmentSteps.label),
					max: 100,
					min: 1,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.scrollWheelVolumeControl.enable.label
					},
					step: 1,
					title: (t) =>
						t((tr) => tr.settings.sections.scrollWheelVolumeControl.settings.adjustmentSteps.title)
				}
			],
			section: "audio",
			type: "group"
		}
	]
});
