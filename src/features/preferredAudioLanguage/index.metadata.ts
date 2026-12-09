import { z } from "zod/v4-mini";

import type { TSelectFunc } from "@/src/types";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

import { audioTrackLanguages, getLanguageLabel } from "./languages";

const disabledReason: TSelectFunc = (t) =>
	t((tr) => tr.pages.options.extras.optionDisabled.singular, {
		OPTION: t(
			(tr) => tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.enable.label
		)
	});

export const metadata = createFeatureMetadata({
	config: {
		allowAutoDubbed: field(z.boolean(), false),
		enabled: field(z.boolean(), false),
		/** Language codes, highest preference first, one per line. */
		languages: field(z.string(), "")
	},
	dependencies: { includePages: ["watch", "shorts"] },
	id: "preferredAudioLanguage",
	loadPhase: 2,
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "preferredAudioLanguage.enabled",
					label: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.enable.label
						),
					title: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.enable.title
						),
					// It falls back to the original track itself, so the two would only fight over the track.
					turnsOff: ["defaultToOriginalAudioTrack.enabled"]
				},
				{
					addLabel: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.languages.add
						),
					component: "ranked-list",
					disabledReason,
					disabledWhen: [{ equals: false, setting: "preferredAudioLanguage.enabled" }],
					id: "preferredAudioLanguage.languages",
					label: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.languages.label
						),
					moveDownLabel: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.languages
									.moveDown
						),
					moveUpLabel: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.languages.moveUp
						),
					optionsFrom: () =>
						audioTrackLanguages.map((code) => ({
							label: () => getLanguageLabel(code),
							value: code
						})),
					parentSetting: {
						type: "singular",
						value: (tr) =>
							tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.enable.label
					},
					removeLabel: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.languages.remove
						),
					title: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.languages.title
						)
				},
				{
					component: "checkbox",
					disabledReason,
					disabledWhen: [{ equals: false, setting: "preferredAudioLanguage.enabled" }],
					id: "preferredAudioLanguage.allowAutoDubbed",
					label: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.allowAutoDubbed
									.label
						),
					parentSetting: {
						type: "singular",
						value: (tr) =>
							tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.enable.label
					},
					title: (t) =>
						t(
							(tr) =>
								tr.settings.sections.miscellaneous.settings.preferredAudioLanguage.allowAutoDubbed
									.title
						)
				}
			],
			section: "audio",
			type: "group"
		}
	]
});
