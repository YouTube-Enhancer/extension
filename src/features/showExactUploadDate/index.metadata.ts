import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: { enabled: field(z.boolean(), false) },
	dependencies: {
		// Every video-surface page: the info line needs no fetching, card dates (feeds,
		// sidebars, grids, playlists) are fetched per video through the shared pipeline.
		// channel_posts is deliberately out - community posts are not video cards - and the
		// shorts page shows no dates, so both stay off-surface and one of them serves as
		// the spec's non-target guard. "live" is included because live watch URLs classify
		// as "live" after the player refines them.
		includePages: [
			"channel_home",
			"channel_streams",
			"channel_videos",
			"home",
			"live",
			"playlist",
			"search",
			"subscriptions",
			"watch"
		]
	},
	id: "showExactUploadDate",
	loadPhase: 2,
	settings: [
		{
			component: "checkbox",
			id: "showExactUploadDate.enabled",
			label: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.showExactUploadDate.enable.label),
			title: (t) =>
				t((tr) => tr.settings.sections.miscellaneous.settings.showExactUploadDate.enable.title)
		}
	],
	state: {
		// videoId -> ISO upload date. Upload dates never change, so this doubles as the
		// permanent fetch cache: each video is requested once ever (the videoHistory pattern).
		storage: field(z.record(z.string(), z.string()), {})
	}
});
