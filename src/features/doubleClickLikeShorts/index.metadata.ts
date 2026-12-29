import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["shorts"] },
	id: "doubleClickLikeShorts",
	loadPhase: 2,
	settings: [
		{
			component: "checkbox",
			id: "doubleClickLikeShorts.enabled",
			label: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.doubleClickLikeShorts.enable.label),
			section: "automation",
			title: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.doubleClickLikeShorts.enable.title)
		}
	]
});
