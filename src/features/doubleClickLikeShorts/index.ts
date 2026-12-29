import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { subscribeToDomMutations } from "@/src/utils/dom/observers/domMutationBus";

import { metadata } from "./index.metadata";
import { setupDoubleClickLike } from "./utils";

let boundVideo: Nullable<HTMLVideoElement> = null;
let boundContainer: Nullable<YouTubePlayerDiv> = null;
let unsubscribePlayerBus: Nullable<() => void> = null;

export default createFeature({
	...metadata,
	onDisable: () => {
		// Listener removal is a disposer (registered in onEnable); the bus teardown and binding state stay here.
		unsubscribePlayerBus?.();
		unsubscribePlayerBus = null;
		boundVideo = null;
		boundContainer = null;
	},
	onEnable: () => {
		registry.on("doubleClickLikeShorts", "events", () =>
			eventManager.removeEventListeners("doubleClickLikeShorts")
		);
		setupDoubleClickLikeShorts();
		armPlayerBus();
	},
	onNavigate: () => {
		eventManager.removeEventListeners("doubleClickLikeShorts");
		boundVideo = null;
		boundContainer = null;
		setupDoubleClickLikeShorts();
		armPlayerBus();
	}
});

/**
 * The player can be replaced before or after the registry's navigate event, so binding only at that
 * event risks attaching to the outgoing player and going deaf on the incoming one. Re-arm whenever a
 * new #shorts-player shows up; the bind itself skips a video already bound.
 */
function armPlayerBus() {
	unsubscribePlayerBus?.();
	unsubscribePlayerBus = subscribeToDomMutations("#shorts-player", () => {
		setupDoubleClickLikeShorts();
	});
}

function setupDoubleClickLikeShorts() {
	const shortsContainer = document.querySelector<YouTubePlayerDiv>("#shorts-player");
	if (!shortsContainer) return;
	const video = shortsContainer.querySelector<HTMLVideoElement>("video");
	if (!video || (video === boundVideo && shortsContainer === boundContainer)) return;
	// Drop the previous short's listeners before binding the incoming one: YouTube can keep the outgoing
	// player mounted, and its stale closure (a pending click recorded against the old video) would
	// otherwise act on the incoming short's like button right after the switch.
	eventManager.removeEventListeners("doubleClickLikeShorts");
	boundVideo = video;
	boundContainer = shortsContainer;
	setupDoubleClickLike(shortsContainer, video);
}
