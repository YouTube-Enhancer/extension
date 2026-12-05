import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["watch", "live"] },
	id: "automaticallyDisableClosedCaptions",
	loadPhase: 2,
	settings: [
		{
			component: "checkbox",
			disabledReason: (t) =>
				t((tr) => tr.pages.options.notifications.error.optionConflict, {
					OPTION: t(
						(tr) =>
							tr.settings.sections.miscellaneous.settings.automaticallyDisableClosedCaptions.enable
								.label
					)
				}),
			disabledWhen: [
				{
					equals: true,
					feature: "automaticallyEnableClosedCaptions",
					setting: "automaticallyEnableClosedCaptions.enabled"
				}
			],
			id: "automaticallyDisableClosedCaptions.enabled",
			label: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.automaticallyDisableClosedCaptions.enable
							.label
				),
			section: "automation",
			title: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.automaticallyDisableClosedCaptions.enable
							.title
				)
		}
	]
});
