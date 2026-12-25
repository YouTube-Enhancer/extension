import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false), expandPlayer: field(z.boolean(), false) },
	dependencies: { includePages: ["watch", "live"] },
	id: "hideSidebarRecommendedVideos",
	loadPhase: 2,
	settings: [
		{
			component: "checkbox",
			id: "hideSidebarRecommendedVideos.enabled",
			label: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.hideSidebarRecommendedVideos.enable.label
				),
			section: "hide",
			title: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.hideSidebarRecommendedVideos.enable.title
				)
		},
		{
			component: "checkbox",
			id: "hideSidebarRecommendedVideos.expandPlayer",
			label: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.hideSidebarRecommendedVideos.expandPlayer
							.label
				),
			parentSetting: {
				type: "singular",
				value: (tr) =>
					tr.settings.sections.miscellaneous.settings.hideSidebarRecommendedVideos.enable.label
			},
			section: "hide",
			title: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.hideSidebarRecommendedVideos.expandPlayer
							.title
				)
		}
	]
});
