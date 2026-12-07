import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";
import { videoHistoryResumeTypes, videoHistoryStatuses } from "@/src/features/videoHistory/types";

/**
 * One entry of the persisted history map, defined here alongside the feature metadata like every
 * other stateful feature. Exported so the content script enforces the exact same schema at the
 * page-facing write boundary instead of keeping a second copy of the shape.
 */
const videoHistoryEntrySchema = z.object({
	// Bounded here rather than at each writer: the entry id is a video id (11 chars), and the
	// shared schema is what the content script enforces at the page-facing write boundary, so an
	// unbounded id would let a page fatten entries until the merged map exhausts storage quota.
	// (zod/v4-mini has no `.max()` string method; `check(z.maxLength(64))` is its equivalent.)
	id: z.string().check(z.maxLength(64)),
	status: z.enum(videoHistoryStatuses),
	timestamp: z.number()
});
export { videoHistoryEntrySchema };

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		resumeType: field(z.enum(videoHistoryResumeTypes), "prompt")
	},
	dependencies: { includePages: ["watch"] },
	id: "videoHistory",
	loadPhase: 2,
	sectionTitle: (t) => t((tr) => tr.settings.sections.videoHistory.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "videoHistory.enabled",
					label: (t) => t((tr) => tr.settings.sections.videoHistory.enable.label),
					title: (t) => t((tr) => tr.settings.sections.videoHistory.enable.title)
				},
				{
					component: "select",
					disabledWhen: [{ equals: false, setting: "videoHistory.enabled" }],
					id: "videoHistory.resumeType",
					label: (t) =>
						t((tr) => tr.settings.sections.videoHistory.settings.resumeType.select.label),
					optionsFrom: () =>
						videoHistoryResumeTypes.map((value) => ({
							label: (t) =>
								t(
									(tr) =>
										tr.settings.sections.videoHistory.settings.resumeType.select.options[value]
								),
							value
						})),
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.videoHistory.enable.label
					},
					title: (t) =>
						t((tr) => tr.settings.sections.videoHistory.settings.resumeType.select.title)
				},
				// Deliberately not gated on videoHistory.enabled: entries survive the feature being
				// turned off, and clearing them is exactly what a user who disabled the feature
				// (or is recovering from a bad resume position) needs to do.
				{
					action: "clearVideoHistory",
					label: (t) => t((tr) => tr.settings.sections.videoHistory.settings.clearHistory.label),
					title: (t) => t((tr) => tr.settings.sections.videoHistory.settings.clearHistory.title),
					type: "action"
				}
			],
			section: "videoHistory",
			type: "group"
		}
	],
	state: {
		storage: field(z.record(z.string(), videoHistoryEntrySchema), {})
	}
});
