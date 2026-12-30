import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["watch", "live"] },
	id: "keepScrubPreviewsVisible",
	loadPhase: 1,
	settings: [
		{
			component: "checkbox",
			id: "keepScrubPreviewsVisible.enabled",
			label: (t) =>
				t(
					(tr) => tr.settings.sections.miscellaneous.settings.keepScrubPreviewsVisible.enable.label
				),
			section: "playback",
			title: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.keepScrubPreviewsVisible.enable.title)
		}
	]
});
