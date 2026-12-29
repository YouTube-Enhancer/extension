import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["watch", "live"] },
	id: "automaticTheaterMode",
	loadPhase: 2,
	settings: [
		{
			component: "checkbox",
			disabledReason: (t) =>
				t((tr) => tr.pages.options.notifications.error.optionConflict, {
					OPTION: t(
						(tr) =>
							tr.settings.sections.miscellaneous.settings.automaticallyMaximizePlayer.enable.label
					)
				}),
			disabledWhen: [
				{
					equals: true,
					feature: "automaticallyMaximizePlayer",
					setting: "automaticallyMaximizePlayer.enabled"
				}
			],
			id: "automaticTheaterMode.enabled",
			label: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.automaticTheaterMode.enable.label),
			section: "automation",
			title: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.automaticTheaterMode.enable.title)
		}
	]
});
