import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["watch", "shorts"] },
	id: "defaultToOriginalAudioTrack",
	loadPhase: 2,
	settings: [
		{
			component: "checkbox",
			disabledReason: (t) =>
				t((tr) => tr.pages.options.notifications.error.optionConflict, {
					OPTION: t(
						(tr) => tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.enable.label
					)
				}),
			// Preferred audio language falls back to the original track itself and turns this off when enabled.
			disabledWhen: [
				{
					equals: true,
					feature: "preferredAudioLanguage",
					setting: "preferredAudioLanguage.enabled"
				}
			],
			id: "defaultToOriginalAudioTrack.enabled",
			label: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.defaultToOriginalAudioTrack.enable.label
				),
			section: "audio",
			title: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.defaultToOriginalAudioTrack.enable.title
				)
		}
	]
});
