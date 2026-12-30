// The save and remove requests, shared by the card buttons and the actions-row toggle.

import type { Nullable } from "@/src/types";

import { buildPlaylistEditCommand, dispatchNativeCommand } from "@/src/utils/dom/nativeCommands";
import {
	setNativeButtonBusy,
	type YtButtonViewModelElement
} from "@/src/utils/dom/nativeComponents";
import { createTooltip } from "@/src/utils/dom/tooltip";
import { getInnertubeClient } from "@/src/utils/youtube";

// One entry per video with a request in flight. Blocks double-clicks.
export const inFlightSaves = new Set<string>();

// Paging bound for the removal lookup: the same five-page cap the repo's old playlist walk used.
export const MAX_WATCH_LATER_PAGES = 5;

export function performPlaylistEdit({
	host,
	isCurrent,
	onSuccess,
	removing,
	videoId
}: {
	host: YtButtonViewModelElement;
	isCurrent: () => boolean;
	onSuccess: () => void;
	removing: boolean;
	videoId: string;
}) {
	if (inFlightSaves.has(videoId)) return;

	/**
	 * YouTube's own pipeline goes first, and it shows its own toast. Acceptance is not completion, but YouTube's save
	 * UI is optimistic in the same way.
	 */
	const action = removing ? "ACTION_REMOVE_VIDEO_BY_VIDEO_ID" : "ACTION_ADD_VIDEO";
	if (dispatchNativeCommand(buildPlaylistEditCommand({ action, playlistId: "WL", videoId }))) {
		onSuccess();
		return;
	}

	// Fall back to the Innertube client.
	inFlightSaves.add(videoId);
	setNativeButtonBusy(host, true);
	void (async () => {
		try {
			const youtube = await getInnertubeClient();
			if (removing) {
				// The by-video-id action predates the current endpoint: every
				// payload variant around it answers 400 under signed auth
				// (probed 2026-12-12), and the watch page ships no removal
				// endpoint at all. Resolve this row's setVideoId from Watch
				// Later over the API and send the exact payload
				// removeFromPlaylist proved (ACTION_REMOVE_VIDEO + setVideoId
				// + params); the raw walk reads the renderer's own fields, so
				// parse:true would hide the fields behind prototypes, so the walk reads the raw JSON in .data.
				// A large Watch Later paginates, so walk the pages until the row turns up.
				const usedTokens = new Set<string>();
				let continuation: Nullable<string> = null;
				let pages = 0;
				let setVideoId: Nullable<string> = null;
				while (pages < MAX_WATCH_LATER_PAGES) {
					pages++;
					const response = await youtube.actions.execute(
						"/browse",
						continuation ? { continuation } : { browseId: "VLWL" }
					);
					const { continuationTokens, setVideoId: onPage } = walkWatchLaterPage(
						response.data,
						videoId
					);
					if (onPage) {
						setVideoId = onPage;
						break;
					}
					// A repeated token would spin the loop; only an unused one earns another request.
					continuation = continuationTokens.find((token) => !usedTokens.has(token)) ?? null;
					if (!continuation) break;
					usedTokens.add(continuation);
				}
				if (!setVideoId) {
					throw new Error(
						`video not found in Watch Later (ID: ${videoId}) (searched ${pages} page(s))`
					);
				}
				await youtube.actions.execute("/browse/edit_playlist", {
					actions: [{ action: "ACTION_REMOVE_VIDEO", setVideoId }],
					params: "CAFAAQ%3D%3D",
					playlistId: "WL"
				});
			} else {
				await youtube.playlist.addVideos("WL", [videoId]);
			}
			onSuccess();
		} catch (error) {
			// Show no feedback on a page that a teardown already left.
			if (!isCurrent()) return;
			setNativeButtonBusy(host, false);
			showSaveError(host, error, removing);
		} finally {
			inFlightSaves.delete(videoId);
		}
	})();
}

/**
 * Walks one raw browse response for the row's `setVideoId` (the renderer's own fields,
 * `videoId` + `setVideoId`, confirmed on live Watch Later rows) and for the page's browse
 * continuation tokens, walked as JSON so no youtubei.js parser shape is assumed. Tokens live on
 * `continuationCommand.token` or inside a `continuationItemRenderer`, the shapes youtubei.js
 * parses from these responses (its ContinuationCommand reads data.token).
 */
export function walkWatchLaterPage(
	data: unknown,
	videoId: string
): { continuationTokens: string[]; setVideoId: Nullable<string> } {
	const tokens = new Set<string>();
	const stack: unknown[] = [data];
	while (stack.length > 0) {
		const node = stack.pop();
		if (!node || typeof node !== "object") continue;
		if (Array.isArray(node)) {
			for (const item of node) stack.push(item);
			continue;
		}
		const record = node as Record<string, unknown>;
		if (record.videoId === videoId && typeof record.setVideoId === "string") {
			return { continuationTokens: [...tokens], setVideoId: record.setVideoId };
		}
		const command = record.continuationCommand as Record<string, unknown> | undefined;
		if (command && typeof command.token === "string") tokens.add(command.token);
		const { continuationItemRenderer: renderer } = record;
		// A continuation item can carry its token outside continuationCommand; take any token string inside.
		if (renderer && typeof renderer === "object") {
			for (const token of findStringTokens(renderer)) tokens.add(token);
		}
		for (const value of Object.values(record)) stack.push(value);
	}
	return { continuationTokens: [...tokens], setVideoId: null };
}

// Every string `token` on any node of a subtree, for the continuation-item shape with no fixed path.
function findStringTokens(root: unknown): string[] {
	const found: string[] = [];
	const stack: unknown[] = [root];
	while (stack.length > 0) {
		const node = stack.pop();
		if (!node || typeof node !== "object") continue;
		if (Array.isArray(node)) {
			for (const item of node) stack.push(item);
			continue;
		}
		const record = node as Record<string, unknown>;
		if (typeof record.token === "string") found.push(record.token);
		for (const value of Object.values(record)) stack.push(value);
	}
	return found;
}

function showSaveError(host: HTMLElement, error: unknown, removing: boolean) {
	const message = `${window.i18nextInstance.t((translations) =>
		removing
			? translations.pages.content.features.saveToWatchLaterButton.extras.failedToRemoveVideo
			: translations.pages.content.features.saveToWatchLaterButton.extras.failedToSaveVideo
	)}: ${error instanceof Error ? error.message : String(error)}`;
	// Errors stay attached to the button that failed. The snackbar is transient
	// confirmation for successful saves; a failed one needs feedback the user can
	// still see while deciding what to do next.
	const { listener, remove } = createTooltip({
		element: host,
		featureName: "saveToWatchLaterButton",
		id: "yte-feature-saveToWatchLaterButton-tooltip"
	});
	host.dataset.title = message;
	listener();
	// The tooltip removes itself on mouseleave. Remove it as well when the pointer never entered.
	window.setTimeout(remove, 5000);
}
