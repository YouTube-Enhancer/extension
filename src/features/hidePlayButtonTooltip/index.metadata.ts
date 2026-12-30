import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["watch"] },
	id: "hidePlayButtonTooltip",
	loadPhase: 2,
	settings: [
		{
			component: "checkbox",
			id: "hidePlayButtonTooltip.enabled",
			label: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.hidePlayButtonTooltip.enable.label),
			section: "hide",
			title: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.hidePlayButtonTooltip.enable.title)
		}
	]
});
