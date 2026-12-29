import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	// Shorts page (landing redirect) plus the pages that carry Shorts links, where the click layer
	// converts the click into a router-internal watch navigation. `watch` is included because its
	// up-next shelf carries Shorts links too.
	dependencies: {
		includePages: ["shorts", "home", "search", "subscriptions", "channel_videos", "watch"]
	},
	id: "convertShortsToRegularVideo",
	// Earliest possible redirect: a Shorts URL should leave for the watch player before the
	// Shorts page paints more than it has to.
	loadPhase: 0,
	settings: [
		{
			component: "checkbox",
			id: "convertShortsToRegularVideo.enabled",
			label: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.convertShortsToRegularVideo.enable.label
				),
			section: "automation",
			title: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.convertShortsToRegularVideo.enable.title
				)
		}
	]
});
