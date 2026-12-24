import type { configuration, Nullable } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { isWatchPage } from "@/src/utils/url";

import type { PlaylistLengthParameters } from "./utils";

import { PlaylistLengthController } from "./controller";
import { metadata } from "./index.metadata";

let controller: Nullable<PlaylistLengthController> = null;

function cleanupPlaylistLength() {
	controller?.destroy();
	controller = null;
}

async function setupPlaylistLength(config: configuration["playlistLength"]) {
	const params: PlaylistLengthParameters = {
		pageType: isWatchPage() ? "watch" : "playlist",
		playlistLengthGetMethod: config.lengthGetMethod,
		playlistWatchTimeGetMethod: config.watchTimeGetMethod
	};

	controller = new PlaylistLengthController(params);
	await controller.initialize();
}

export default createFeature({
	...metadata,
	/**
	 * Rebuild in place instead of re-entering updateFeatureEnabledState(false) then
	 * (true): both calls land while this feature already holds the per-feature
	 * config-change lock, so they queue, the disable is dropped by the enable that
	 * shares their last-write-wins slot, and the replay resolves "no change" -
	 * neither onDisable nor onEnable runs and the widget keeps its old text.
	 * Same shape as playlistManagementButtons' onConfigChange for the same situation.
	 */
	onConfigChange: async (config) => {
		if (!config.enabled) return;
		cleanupPlaylistLength();
		await setupPlaylistLength(config);
	},
	onDisable: cleanupPlaylistLength,
	onEnable: async (config) => {
		// A reconcile hands this feature onConfigChange before onEnable when one write
		// both changes the config and switches the feature on, so a controller can
		// already be live here; tearing it down first keeps the two from stacking
		// (same idiom as playlistManagementButtons' onEnable).
		cleanupPlaylistLength();
		await setupPlaylistLength(config);
	},
	onLanguageChange: () => {
		const element = controller?.getUiElement();
		if (element) {
			element.title = window.i18nextInstance.t(
				(translations) => translations.pages.content.features.playlistLength.title
			);
		}
	},
	onNavigate: async () => {
		cleanupPlaylistLength();
		await setupPlaylistLength(registry.getConfig("playlistLength"));
	}
});
