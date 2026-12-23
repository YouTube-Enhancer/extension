import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: { includePages: ["watch", "live"] },
	id: "showControlsWhileScrubbing",
	loadPhase: 1,
	settings: [
		{
			component: "checkbox",
			id: "showControlsWhileScrubbing.enabled",
			label: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.showControlsWhileScrubbing.enable.label
				),
			section: "playback",
			title: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.showControlsWhileScrubbing.enable.title
				)
		}
	]
});
