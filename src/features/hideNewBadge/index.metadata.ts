import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["watch"] },
	id: "hideNewBadge",
	loadPhase: 0,
	settings: [
		{
			component: "checkbox",
			id: "hideNewBadge.enabled",
			label: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.hideNewBadge.enable.label),
			section: "hide",
			title: (t) => t((tr) => tr.settings.sections.miscellaneous.settings.hideNewBadge.enable.title)
		}
	]
});
