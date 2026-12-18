import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["watch"] },
	id: "showFullChapterTitleOnHover",
	loadPhase: 1,
	settings: [
		{
			component: "checkbox",
			id: "showFullChapterTitleOnHover.enabled",
			label: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.showFullChapterTitleOnHover.enable.label
				),
			section: "appearance",
			title: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.showFullChapterTitleOnHover.enable.title
				)
		}
	]
});
