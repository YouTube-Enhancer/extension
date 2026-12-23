import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	// watch and live only. Shorts are a swipe feed (the next reel is meant to start on its own)
	// and home videos are muted teasers, so both are deliberately out of scope.
	dependencies: { includePages: ["watch", "live"] },
	id: "pauseUntilClick",
	// Phase 0: the feature has to be listening before the player's ~3.5 s autoplay fires.
	loadPhase: 0,
	settings: [
		{
			component: "checkbox",
			id: "pauseUntilClick.enabled",
			label: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.pauseUntilClick.enable.label),
			section: "automation",
			title: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.pauseUntilClick.enable.title)
		}
	]
});
