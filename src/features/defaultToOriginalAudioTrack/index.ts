import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { createAudioTrackSwitcher } from "@/src/utils/player/audioTrack/switcher";
import { findDefaultTrack } from "@/src/utils/player/audioTrack/tracks";

import { metadata } from "./index.metadata";

const switcher = createAudioTrackSwitcher();

/** Saves the current track for a later restore, then switches to the original (non-auto-dubbed) one. */
function applyOriginalTrack() {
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
