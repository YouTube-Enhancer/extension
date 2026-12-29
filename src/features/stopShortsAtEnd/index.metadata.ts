import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["shorts"] },
	id: "stopShortsAtEnd",
	loadPhase: 2,
	settings: [
		{
			component: "checkbox",
			id: "stopShortsAtEnd.enabled",
			label: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.stopShortsAtEnd.enable.label),
			section: "automation",
			title: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.stopShortsAtEnd.enable.title)
		}
	]
});
