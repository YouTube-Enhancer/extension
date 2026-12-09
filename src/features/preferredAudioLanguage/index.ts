import type { configuration } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { createAudioTrackSwitcher } from "@/src/utils/player/audioTrack/switcher";
import {
	type AudioTrackPreferences,
	findPreferredTrack
} from "@/src/utils/player/audioTrack/tracks";
import { parseLineList } from "@/src/utils/string";

import { metadata } from "./index.metadata";

type FeatureConfig = configuration["preferredAudioLanguage"];

const switcher = createAudioTrackSwitcher();

/** Saves the current track for a later restore, then switches to the preferred one. */
function applyPreferredTrack(config: FeatureConfig) {
	const preferences = getPreferences(config);
	void registry.playerRetry(
		metadata.id,
		[
			switcher.makeSaveTask(),
			switcher.makeSwitchTask((tracks) => findPreferredTrack(tracks, preferences))
		],
		["saveTrack", "setPreferred"],
		{ maxAttempts: 15, pageTypes: ["watch", "shorts"], waitForLoaded: true }
	);
}

function getPreferences({ allowAutoDubbed, languages }: FeatureConfig): AudioTrackPreferences {
	return { allowAutoDubbed, languages: parseLineList(languages) };
}

export default createFeature({
	...metadata,
	onConfigChange: (config) => {
		// Picking another language while a video plays applies it right away.
		if (config.enabled) applyPreferredTrack(config);
	},
	onDisable: () => {
		void registry.playerRetry(metadata.id, [switcher.makeRestoreTask()], ["restoreAudio"], {
			maxAttempts: 15,
			pageTypes: ["watch", "shorts"],
			waitForLoaded: true
		});
	},
	onEnable: (config) => {
		applyPreferredTrack(config);
	},
	onNavigate: (config) => {
		// Save first: the video changed without onEnable running again, so the track to restore is this video's.
		applyPreferredTrack(config);
	}
});
