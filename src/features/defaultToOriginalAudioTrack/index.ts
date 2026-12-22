import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
// Documented exception (AGENTS "never import one feature's internals"): the exclusion guard needs
// the sibling's defaults for getConfigOr, mirroring the playbackSpeed/playerSpeed pair.
import { metadata as preferredAudioLanguageMetadata } from "@/src/features/preferredAudioLanguage/index.metadata";
import { getConfigOr } from "@/src/ui/configProvider";
import { createAudioTrackSwitcher } from "@/src/utils/player/audioTrack/switcher";
import {
	findDefaultTrack,
	resolveAudioTrackPreferenceOwner
} from "@/src/utils/player/audioTrack/tracks";

import { metadata } from "./index.metadata";

const switcher = createAudioTrackSwitcher();

/** Saves the current track for a later restore, then switches to the original (non-auto-dubbed) one. */
function applyOriginalTrack() {
	// The turnsOff exclusion is applied only by the settings checkbox handler, which cannot see
	// config paths from imports, migrations or devtools writes; this guard enforces the declared
	// winner on those paths too (both the save and the switch below).
	if (
		resolveAudioTrackPreferenceOwner({
			defaultToOriginalAudioTrack: getConfigOr("defaultToOriginalAudioTrack", metadata.defaults),
			preferredAudioLanguage: getConfigOr(
				"preferredAudioLanguage",
				preferredAudioLanguageMetadata.defaults
			)
		}) !== "defaultToOriginalAudioTrack"
	) {
		return;
	}
	void registry.playerRetry(
		metadata.id,
		[switcher.makeSaveTask(), switcher.makeSwitchTask(findDefaultTrack)],
		["saveTrack", "setDefault"],
		{ maxAttempts: 15, pageTypes: ["watch", "shorts"], waitForLoaded: true }
	);
}

export default createFeature({
	...metadata,
	onDisable: () => {
		void registry.playerRetry(metadata.id, [switcher.makeRestoreTask()], ["restoreAudio"], {
			maxAttempts: 15,
			pageTypes: ["watch", "shorts"],
			waitForLoaded: true
		});
	},
	onEnable: () => {
		applyOriginalTrack();
	},
	onNavigate: () => {
		// Save first: the video changed without onEnable running again, so the track to restore is this video's.
		applyOriginalTrack();
	}
});
