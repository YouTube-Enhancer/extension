import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";
import { youtubePlayerMaxSpeed, youtubePlayerMinSpeed, youtubePlayerSpeedStep } from "@/src/types";

export const metadata = createFeatureMetadata({
	config: {
		channelSpeeds: field(z.string(), ""),
		enabled: field(z.boolean(), false),
		// Per-kind overrides use 0 as the off sentinel, so 1 stays expressible as an active override
		// (e.g. Music back to 1x while the default speed is 2x). No Live override: YouTube ignores
		// playback-rate changes on live streams.
		musicSpeed: field(z.number(), 0),
		shortsSpeed: field(z.number(), 0),
		speed: field(z.number(), 1)
	},
	dependencies: { includePages: ["watch", "shorts"] },
	id: "playerSpeed",
	loadPhase: 0,
	sectionTitle: (t) => t((tr) => tr.settings.sections.playback.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "playerSpeed.enabled",
					label: (t) => t((tr) => tr.settings.sections.playerSpeed.enable.label),
					title: (t) => t((tr) => tr.settings.sections.playerSpeed.enable.title)
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "playerSpeed.enabled" }],
					id: "playerSpeed.speed",
					label: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.speed.select.label),
					max: youtubePlayerMaxSpeed,
					min: youtubePlayerMinSpeed,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.playerSpeed.enable.label
					},
					step: youtubePlayerSpeedStep,
					title: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.speed.select.title)
				},
				{
					content: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.kindSpeeds.title),
					type: "text"
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "playerSpeed.enabled" }],
					id: "playerSpeed.musicSpeed",
					label: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.musicSpeed.select.label),
					max: youtubePlayerMaxSpeed,
					min: 0,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.playerSpeed.enable.label
					},
					step: youtubePlayerSpeedStep,
					title: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.musicSpeed.select.title)
				},
				{
					component: "number",
					disabledWhen: [{ equals: false, setting: "playerSpeed.enabled" }],
					id: "playerSpeed.shortsSpeed",
					label: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.shortsSpeed.select.label),
					max: youtubePlayerMaxSpeed,
					min: 0,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.playerSpeed.enable.label
					},
					step: youtubePlayerSpeedStep,
					title: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.shortsSpeed.select.title)
				},
				{
					addLabel: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.channelSpeeds.add),
					channelIdLabel: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.channelSpeeds.channelId),
					component: "key-value-list",
					disabledWhen: [{ equals: false, setting: "playerSpeed.enabled" }],
					getChannelIdFromLinkLabel: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.channelSpeeds.getChannelIdFromLink),
					id: "playerSpeed.channelSpeeds",
					label: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.channelSpeeds.label),
					max: youtubePlayerMaxSpeed,
					min: youtubePlayerMinSpeed,
					parentSetting: {
						type: "singular",
						value: (tr) => tr.settings.sections.playerSpeed.enable.label
					},
					pasteLinkPlaceholder: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.channelSpeeds.pasteLinkPlaceholder),
					removeLabel: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.channelSpeeds.remove),
					speedLabel: (t) =>
						t((tr) => tr.settings.sections.playerSpeed.settings.channelSpeeds.speed),
					step: youtubePlayerSpeedStep,
					title: (t) => t((tr) => tr.settings.sections.playerSpeed.settings.channelSpeeds.title)
				}
			],
			section: "playback",
			type: "group"
		}
	],
	state: { playbackSpeed: field(z.number(), 1) }
});
