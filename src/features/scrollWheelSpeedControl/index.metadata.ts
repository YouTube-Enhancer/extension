import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";
import { modifierKeys } from "@/src/types";

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		/**
		 * Defaults to true so the shipped behaviour survives the new option: until now the modifier key was
		 * always required, and the volume control's opposite default (false) reflects its own shipped
		 * bare-scroll behaviour.
		 */
		holdModifierKey: field(z.boolean(), true),
		modifierKey: field(z.enum(modifierKeys), "altKey"),
		steps: field(z.number(), 0.25)
	},
	dependencies: { includePages: ["watch", "shorts"] },
	id: "scrollWheelSpeedControl",
	loadPhase: 0,
	sectionTitle: (t) => t((tr) => tr.settings.sections.playback.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "scrollWheelSpeedControl.enabled",
					label: (t) => t((tr) => tr.settings.sections.scrollWheelSpeedControl.enable.label),
					title: (t) => t((tr) => tr.settings.sections.scrollWheelSpeedControl.enable.title)
				},
				{
					component: "checkbox",
					// The volume feature's enable toggle already refuses to turn on while the speed control is
					// bare, so this is the reverse move: unchecking the modifier while volume is on must not
					// create the same one-gesture conflict. When the speed control itself is off, the reason
					// names that gate instead, so the conflict text does not show for a merely disabled feature.
					disabledReason: (t, settings) =>
						settings.scrollWheelVolumeControl.enabled
							? t((tr) => tr.pages.options.notifications.error.scrollWheelConflict.noModifier)
							: t((tr) => tr.pages.options.extras.optionDisabled.singular, {
									OPTION: t((tr) => tr.settings.sections.scrollWheelSpeedControl.enable.label)
								}),
					disabledWhen: [
						{ equals: false, setting: "scrollWheelSpeedControl.enabled" },
						{
							equals: true,
							feature: "scrollWheelVolumeControl",
							setting: "scrollWheelVolumeControl.enabled"
						}
					],
					id: "scrollWheelSpeedControl.holdModifierKey",
					label: (t) =>
						t((tr) => tr.settings.sections.scrollWheelSpeedControl.settings.holdModifierKey.label),
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.scrollWheelSpeedControl.enable.label
					},
					title: (t) =>
						t((tr) => tr.settings.sections.scrollWheelSpeedControl.settings.holdModifierKey.title)
				},
				{
					component: "select",
					disabledWhen: [
						{ equals: false, setting: "scrollWheelSpeedControl.enabled" },
						{ equals: false, setting: "scrollWheelSpeedControl.holdModifierKey" }
					],
					id: "scrollWheelSpeedControl.modifierKey",
					label: (t) =>
						t(
							(tr) => tr.settings.sections.scrollWheelSpeedControl.settings.modifierKey.select.label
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
										tr.settings.sections.scrollWheelSpeedControl.settings.holdModifierKey.label
								}
							: {
									type: "singular",
									value: (tr) => tr.settings.sections.scrollWheelSpeedControl.enable.label
								},
					title: (t) =>
						t(
							(tr) => tr.settings.sections.scrollWheelSpeedControl.settings.modifierKey.select.title
						)
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "scrollWheelSpeedControl.enabled" }],
					id: "scrollWheelSpeedControl.steps",
					label: (t) =>
						t((tr) => tr.settings.sections.scrollWheelSpeedControl.settings.adjustmentSteps.label),
					max: 1,
					min: 0.05,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.scrollWheelSpeedControl.enable.label
					},
					step: 0.05,
					title: (t) =>
						t((tr) => tr.settings.sections.scrollWheelSpeedControl.settings.adjustmentSteps.title)
				}
			],
			section: "playback",
			type: "group"
		}
	]
});
