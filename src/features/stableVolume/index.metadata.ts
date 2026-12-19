import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

import { stableVolumeModes } from "./types";

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		mode: field(z.enum(stableVolumeModes), "off")
	},
	dependencies: { includePages: ["watch", "live"] },
	id: "stableVolume",
	loadPhase: 2,
	sectionTitle: (t) => t((tr) => tr.settings.sections.automation.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "stableVolume.enabled",
					label: (t) =>
						t((tr) => tr.settings.sections.miscellaneous.settings.stableVolume.enable.label),
					title: (t) =>
						t((tr) => tr.settings.sections.miscellaneous.settings.stableVolume.enable.title)
				},
				{
					component: "select",
					disabledWhen: [{ equals: false, setting: "stableVolume.enabled" }],
					id: "stableVolume.mode",
					label: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.stableVolume.settings.mode.select.label
						),
					optionsFrom: () =>
						stableVolumeModes.map((mode) => ({
							label: (t) =>
								t(
									(tr) =>
										tr.settings.sections.miscellaneous.settings.stableVolume.settings.mode.select
											.options[mode]
								),
							value: mode
						})),
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.miscellaneous.settings.stableVolume.enable.label
					},
					title: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.stableVolume.settings.mode.select.title
						)
				}
			],
			section: "automation",
			type: "group"
		}
	]
});
