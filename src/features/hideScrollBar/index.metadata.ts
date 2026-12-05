import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	id: "hideScrollBar",
	loadPhase: 0,
	settings: [
		{
			component: "checkbox",
			id: "hideScrollBar.enabled",
			label: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.hideScrollbar.enable.label),
			section: "appearance",
			title: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.hideScrollbar.enable.title)
		}
	]
});
