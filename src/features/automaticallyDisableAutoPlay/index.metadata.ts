import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: {
		disableStreamAutoplay: field(z.boolean(), true),
		enabled: field(z.boolean(), false)
	},
	// "live" included so the stream-end guard runs on live-classified pages; the autoplay
	// toggle tasks additionally gate on the watch URL shape themselves.
	dependencies: { includePages: ["watch", "live"] },
	id: "automaticallyDisableAutoPlay",
	loadPhase: 2,
	settings: [
		{
			component: "checkbox",
			id: "automaticallyDisableAutoPlay.enabled",
			label: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.automaticallyDisableAutoPlay.enable.label
				),
			section: "automation",
			title: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.automaticallyDisableAutoPlay.enable.title
				)
		},
		{
			component: "checkbox",
			disabledWhen: [{ equals: false, setting: "automaticallyDisableAutoPlay.enabled" }],
			id: "automaticallyDisableAutoPlay.disableStreamAutoplay",
			label: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.automaticallyDisableAutoPlay.settings
							.disableStreamAutoplay.label
				),
			parentSetting: {
				type: "singular",
				value: (tr) =>
					tr.settings.sections.miscellaneous.settings.automaticallyDisableAutoPlay.enable.label
			},
			section: "automation",
			title: (t) =>
				t(
					(tr) =>
						tr.settings.sections.miscellaneous.settings.automaticallyDisableAutoPlay.settings
							.disableStreamAutoplay.title
				)
		}
	]
});
