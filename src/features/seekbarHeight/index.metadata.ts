import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		height: field(
			z.number().check(z.refine((value) => Number.isInteger(value) && value >= 6 && value <= 60)),
			30
		),
		hideThumb: field(z.boolean(), true)
	},
	dependencies: { includePages: ["watch", "live"] },
	id: "seekbarHeight",
	loadPhase: 1,
	sectionTitle: (t) => t((tr) => tr.settings.sections.appearance.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "seekbarHeight.enabled",
					label: (t) => t((tr) => tr.settings.sections.seekbarHeight.enable.label),
					title: (t) => t((tr) => tr.settings.sections.seekbarHeight.enable.title)
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "seekbarHeight.enabled" }],
					id: "seekbarHeight.height",
					label: (t) => t((tr) => tr.settings.sections.seekbarHeight.settings.height.label),
					max: 60,
					min: 6,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.seekbarHeight.enable.label
					},
					step: 1,
					title: (t) => t((tr) => tr.settings.sections.seekbarHeight.settings.height.title)
				},
				{
					component: "checkbox",
					disabledWhen: [{ equals: false, setting: "seekbarHeight.enabled" }],
					id: "seekbarHeight.hideThumb",
					label: (t) => t((tr) => tr.settings.sections.seekbarHeight.settings.hideThumb.label),
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.seekbarHeight.enable.label
					},
					title: (t) => t((tr) => tr.settings.sections.seekbarHeight.settings.hideThumb.title)
				}
			],
			section: "appearance",
			type: "group"
		}
	]
});
