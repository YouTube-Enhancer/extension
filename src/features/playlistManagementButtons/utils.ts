import type { Nullable } from "@/src/types";

import { getInnertubeClient } from "@/src/utils/youtube";

type EditPlaylistResponse = {
	frameworkUpdates: {
		entityBatchUpdate: Record<string, unknown>;
	};
	newHeader: {
		playlistHeaderRenderer: Record<string, unknown>;
	};
};

/** One row's "Remove from watch history" menu item, as the history page ships it. */
type HistoryRemoval = {
	feedbackToken: string;
};

/** The chain from the history page's SSR payload down to a row's sheet menu. */
type LockupMetadata = {
	lockupMetadataViewModel?: {
		menuButton?: {
			buttonViewModel?: {
				onTap?: {
					innertubeCommand?: {
						showSheetCommand?: {
							panelLoadingStrategy?: {
								inlineContent?: {
									sheetViewModel?: {
										content?: { listViewModel?: { listItems?: SheetRow[] } };
									};
								};
							};
						};
					};
				};
			};
		};
	};
};

type SheetRow = {
	leadingImage?: { sources?: Array<{ clientResource?: { imageName?: string } }> };
	listItemViewModel?: SheetRow;
	rendererContext?: { commandContext?: { onTap?: SheetRowTap } };
};

/** The innertube command shape under a sheet row's `rendererContext.commandContext.onTap`. */
type SheetRowTap = {
	feedbackEndpoint?: { feedbackToken?: string };
	innertubeCommand?: {
		feedbackEndpoint?: { feedbackToken?: string };
	};
};

/**
 * Removes a video from the account's watch history.
 *
 * YouTube's `FEhistory` browse now answers API sessions with an onboarding
 * nudge ("Keep track of what you watch") instead of the rows, so
 * youtubei.js's `History.removeVideo` never finds its target and every
 * call failed with "Video not found in watch history" — mark as unwatched
 * was broken for all users (probed 2026-12-12; the nudge comes back even
 * with the page's own ytcfg context). The rows do ship in the history
 * page's SSR payload (`ytInitialData`) carrying the per-row "Remove from
 * watch history" feedback token, and posting that token to `/feedback`
 * through youtubei.js's `actions.execute` (library-signed, session
 * context injected) is accepted — that round trip is what this
 * implements, verified end-to-end.
 *
 * First page only: the SSR payload carries no continuation token and the
 * feed issues no pagination request on scroll, so deeper history has no
 * observed machine-readable surface yet (the old implementation's five
 * page walk is unreachable while the browse itself is gated).
 */
export async function removeFromHistory(videoId: string) {
	const removal = findHistoryRemoval(await fetchHistoryInitialData(), videoId);
	if (!removal) {
		throw new Error(`Video not found in watch history (ID: ${videoId})`);
	}
	if (!(await submitHistoryRemoval(removal))) {
		throw new Error(`YouTube rejected the watch history edit (ID: ${videoId})`);
	}
}

export async function removeFromPlaylist(playlistId: string, setVideoIds: string[]) {
	const youtube = await getInnertubeClient();
	const response = await youtube.actions.execute("/browse/edit_playlist", {
		actions: setVideoIds.map((setVideoId) => ({
			action: "ACTION_REMOVE_VIDEO",
			setVideoId
		})),
		params: "CAFAAQ%3D%3D",
		playlistId
	});

	const editPlaylistResponse = response.data as EditPlaylistResponse;

	document.querySelector("ytd-app")?.dispatchEvent(
		new CustomEvent("yt-action", {
			detail: {
				actionName: "yt-playlist-remove-videos-action",
				args: [{ playlistRemoveVideosAction: { setVideoIds } }],
				returnValue: []
			}
		})
	);

	const updateRegularPlaylistSidebar = () => {
		const { entityBatchUpdate } = editPlaylistResponse.frameworkUpdates || {};

		if (entityBatchUpdate) {
			document.querySelector("ytd-app")?.dispatchEvent(
				new CustomEvent("yt-action", {
					detail: {
						actionName: "yt-entity-update-command",
						args: [{ entityUpdateCommand: { entityBatchUpdate } }],
						returnValue: []
					}
				})
			);
		}
	};

	const updateWatchLaterPlaylistSidebar = () => {
		const { playlistHeaderRenderer } = editPlaylistResponse.newHeader || {};

		if (playlistHeaderRenderer) {
			document.querySelector("ytd-playlist-header-renderer")?.dispatchEvent(
				new CustomEvent("yt-action", {
					detail: {
						actionName: "yt-new-playlist-header",
						args: [playlistHeaderRenderer],
						returnValue: []
					}
				})
			);
		}
	};

	updateRegularPlaylistSidebar();
	updateWatchLaterPlaylistSidebar();
}

/** Fetches the history feed's HTML and parses its embedded `ytInitialData`. */
async function fetchHistoryInitialData(): Promise<unknown> {
	const response = await fetch("/feed/history", { headers: { accept: "text/html" } });
	if (!response.ok) throw new Error(`watch history page responded ${response.status}`);
	const html = await response.text();
	const marker = html.indexOf("ytInitialData = ");
	if (marker < 0) throw new Error("watch history page shipped no ytInitialData");
	const start = html.indexOf("{", marker);
	// Balanced-brace scan: JSON strings cannot contain unescaped braces, so
	// the first balanced object after the marker is the whole payload.
	let depth = 0;
	let end = -1;
	let inString = false;
	let escaped = false;
	for (let index = start; index < html.length; index++) {
		const char = html.charAt(index);
		if (inString) {
			if (escaped) escaped = false;
			else if (char === "\\") escaped = true;
			else if (char === '"') inString = false;
			continue;
		}
		if (char === '"') inString = true;
		else if (char === "{") depth++;
		else if (char === "}") {
			depth--;
			if (depth === 0) {
				end = index + 1;
				break;
			}
		}
	}
	if (end < 0) throw new Error("watch history payload is unbalanced");
	const payload: unknown = JSON.parse(html.slice(start, end));
	return payload;
}

/** Walks the payload for the target row's lockup and its DELETE sheet item. */
function findHistoryRemoval(data: unknown, videoId: string): Nullable<HistoryRemoval> {
	const stack: unknown[] = [data];
	while (stack.length > 0) {
		const node = stack.pop();
		if (!node || typeof node !== "object") continue;
		if (Array.isArray(node)) {
			for (const item of node) stack.push(item);
			continue;
		}
		const record = node as Record<string, unknown>;
		if (record.contentId === videoId || record.videoId === videoId) {
			const removal = removalFromLockupMenu(record.metadata);
			if (removal) return removal;
		}
		for (const value of Object.values(record)) stack.push(value);
	}
	return null;
}

/** Reads the DELETE item's feedback token out of one lockup's sheet menu. */
function removalFromLockupMenu(metadata: unknown): Nullable<HistoryRemoval> {
	if (!metadata || typeof metadata !== "object") return null;
	const chain = (metadata as LockupMetadata).lockupMetadataViewModel?.menuButton?.buttonViewModel;
	const items =
		chain?.onTap?.innertubeCommand?.showSheetCommand?.panelLoadingStrategy?.inlineContent
			?.sheetViewModel?.content?.listViewModel?.listItems;
	if (!items) return null;
	for (const raw of items) {
		// Rows arrive wrapped ({ listItemViewModel: {...} }); the download
		// entry keeps its own wrapper, which simply never matches DELETE.
		const item = raw.listItemViewModel ?? raw;
		const isRemove = item.leadingImage?.sources?.some(
			(source) => source.clientResource?.imageName === "DELETE"
		);
		if (!isRemove) continue;
		const tap = item.rendererContext?.commandContext?.onTap;
		const feedbackToken =
			tap?.innertubeCommand?.feedbackEndpoint?.feedbackToken ??
			tap?.feedbackEndpoint?.feedbackToken;
		if (!feedbackToken) continue;
		return { feedbackToken };
	}
	return null;
}

/** Posts the removal through youtubei.js, which signs the request (SAPISID) and injects the session context. */
async function submitHistoryRemoval(removal: HistoryRemoval): Promise<boolean> {
	const youtube = await getInnertubeClient();
	const response = await youtube.actions.execute("/feedback", {
		feedbackTokens: [removal.feedbackToken],
		isFeedbackTokenUnencrypted: false,
		shouldMerge: false
	});
	const data = response.data as { feedbackResponses?: Array<{ isProcessed?: boolean }> };
	return data.feedbackResponses?.[0]?.isProcessed === true;
}
