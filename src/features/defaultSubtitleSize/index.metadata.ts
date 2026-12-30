import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

import { defaultSubtitleSizes } from "./types";

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		size: field(z.enum(defaultSubtitleSizes), "100%")
	},
	dependencies: { includePages: ["watch", "live"] },
	id: "defaultSubtitleSize",
	loadPhase: 2,
	sectionTitle: (t) => t((tr) => tr.settings.sections.automation.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "defaultSubtitleSize.enabled",
					label: (t) =>
						t((tr) => tr.settings.sections.miscellaneous.settings.defaultSubtitleSize.enable.label),
					title: (t) =>
						t((tr) => tr.settings.sections.miscellaneous.settings.defaultSubtitleSize.enable.title)
				},
				{
					component: "select",
					disabledWhen: [{ equals: false, setting: "defaultSubtitleSize.enabled" }],
					id: "defaultSubtitleSize.size",
					label: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.defaultSubtitleSize.settings.size.select
									.label
						),
					optionsFrom: () =>
						defaultSubtitleSizes.map((size) => ({
							label: (t) =>
								t(
									(tr) =>
										tr.settings.sections.miscellaneous.settings.defaultSubtitleSize.settings.size
											.select.options[size]
								),
							value: size
						})),
					parentSetting: {
						type: "singular",
						value: (tr) =>
							tr.settings.sections.miscellaneous.settings.defaultSubtitleSize.enable.label
					},
					title: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.defaultSubtitleSize.settings.size.select
									.title
						)
				}
			],
			section: "automation",
			type: "group"
		}
	]
});
