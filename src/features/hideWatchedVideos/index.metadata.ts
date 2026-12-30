import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

import { DEFAULT_MIN_WATCHED_PERCENT, DEFAULT_SHOWN_THRESHOLD } from "./utils";

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		// Music is exempt by default: replaying the same song is normal use, not feed clutter.
		excludeMusicVideos: field(z.boolean(), true),
		minWatchedPercent: field(z.number(), DEFAULT_MIN_WATCHED_PERCENT),
		shownThreshold: field(z.number(), DEFAULT_SHOWN_THRESHOLD)
	},
	dependencies: {
		includePages: ["home", "subscriptions", "search", "channel_videos", "watch"]
	},
	id: "hideWatchedVideos",
	loadPhase: 0,
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "hideWatchedVideos.enabled",
					label: (t) => t((tr) => tr.settings.sections.hideWatchedVideos.enable.label),
					title: (t) => t((tr) => tr.settings.sections.hideWatchedVideos.enable.title)
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "hideWatchedVideos.enabled" }],
					id: "hideWatchedVideos.minWatchedPercent",
					label: (t) =>
						t((tr) => tr.settings.sections.hideWatchedVideos.settings.minWatchedPercent.label),
					max: 100,
					min: 0,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.hideWatchedVideos.enable.label
					},
					step: 1,
					title: (t) =>
						t((tr) => tr.settings.sections.hideWatchedVideos.settings.minWatchedPercent.title)
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "hideWatchedVideos.enabled" }],
					id: "hideWatchedVideos.shownThreshold",
					label: (t) =>
						t((tr) => tr.settings.sections.hideWatchedVideos.settings.shownThreshold.label),
					max: 1000,
					min: 0,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.hideWatchedVideos.enable.label
					},
					step: 1,
					title: (t) =>
						t((tr) => tr.settings.sections.hideWatchedVideos.settings.shownThreshold.title)
				},
				{
					component: "checkbox",
					disabledWhen: [{ equals: false, setting: "hideWatchedVideos.enabled" }],
					id: "hideWatchedVideos.excludeMusicVideos",
					label: (t) =>
						t((tr) => tr.settings.sections.hideWatchedVideos.settings.excludeMusicVideos.label),
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.hideWatchedVideos.enable.label
					},
					title: (t) =>
						t((tr) => tr.settings.sections.hideWatchedVideos.settings.excludeMusicVideos.title)
				},
				{
					action: "clearShownCounts",
					label: (t) =>
						t((tr) => tr.settings.sections.hideWatchedVideos.settings.resetShownCounts.label),
					title: (t) =>
						t((tr) => tr.settings.sections.hideWatchedVideos.settings.resetShownCounts.title),
					type: "action"
				}
			],
			section: "hide",
			type: "group"
		}
	],
	state: {
		shownCounts: field(z.record(z.string(), z.number()), {})
	}
});
