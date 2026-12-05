import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	id: "hidePlayables",
	loadPhase: 0,
	settings: [
		{
			component: "checkbox",
			id: "hidePlayables.enabled",
			label: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.hidePlayables.enable.label),
			section: "hide",
			title: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.hidePlayables.enable.title)
		}
	]
});
