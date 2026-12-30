import type { configuration, Nullable, YtActionEvent } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { createActionButton, createIconSvg } from "@/src/features/playlistManagementButtons/button";
import {
	CHIP_BAR_VIEW_MODEL_HEADER_SELECTOR,
	PLAYLIST_ITEM_SELECTOR,
	REMOVE_ALL_BUTTON_ID,
	REMOVE_BUTTON_CLASS,
	RESET_BUTTON_CLASS
} from "@/src/features/playlistManagementButtons/constants";
import {
	removeFromHistory,
	removeFromPlaylist
} from "@/src/features/playlistManagementButtons/utils";
import { playlistTrashIcon, playlistUndoIcon } from "@/src/icons";
import {
	subscribeToDomMutations,
	type UnsubscribeFromDomMutations
} from "@/src/utils/dom/observers/domMutationBus";
import { IsDarkMode } from "@/src/utils/dom/state";
import { waitForElement } from "@/src/utils/dom/wait";
import { getPlaylistId } from "@/src/utils/playlist/getPlaylistId";
import {
	getThumbnailOverlay,
	getWatchedPercentage,
	THUMBNAIL_PROGRESS_BAR_SELECTORS
} from "@/src/utils/video";

import "./index.css";
import { metadata } from "./index.metadata";

interface YTDPlaylistVideoRenderer extends HTMLElement {
	data: {
		setVideoId: string;
		videoId?: string;
	};
	playlistVideoId?: string;
}

let playlistUnsubscribeBus: Nullable<UnsubscribeFromDomMutations> = null;
let progressUnsubscribeBus: Nullable<UnsubscribeFromDomMutations> = null;
/** Trailing debounce handle coalescing bus bursts into one button pass; see observePlaylist. */
let passesDebounce: Nullable<ReturnType<typeof setTimeout>> = null;
let preparePageDisposeListener: Nullable<(event: Event) => void> = null;
let removeAllButton: Nullable<HTMLButtonElement> = null;
/**
 * Bumped on every setup and cleanup, so a setup still waiting on DOM or network work cannot re-add buttons or
 * re-install its observer after it has been torn down.
 */
let setupGeneration = 0;

const cleanupPlaylistManagementButtons = () => {
	setupGeneration++;
	if (passesDebounce) {
		clearTimeout(passesDebounce);
		passesDebounce = null;
	}
	if (playlistUnsubscribeBus) {
		playlistUnsubscribeBus();
		playlistUnsubscribeBus = null;
	}
	if (progressUnsubscribeBus) {
		progressUnsubscribeBus();
		progressUnsubscribeBus = null;
	}
	if (preparePageDisposeListener) {
		document.removeEventListener("yt-action", preparePageDisposeListener);
		preparePageDisposeListener = null;
	}
	if (removeAllButton) {
		removeAllButton.remove();
		removeAllButton = null;
	}
	const playlistItems = document.querySelectorAll(PLAYLIST_ITEM_SELECTOR);
	playlistItems.forEach((item) => {
		item
			.querySelectorAll(`.${REMOVE_BUTTON_CLASS}, .${RESET_BUTTON_CLASS}`)
			.forEach((btn) => btn.remove());
	});
};

function setupPlaylistManagementButtons(config: configuration["playlistManagementButtons"]) {
	const generation = ++setupGeneration;
	const isStale = () => generation !== setupGeneration;
	preparePageDisposeListener = (event) => {
		if ((event as YtActionEvent).detail.actionName !== "yt-prepare-page-dispose") {
			return;
		}

		void registry.updateFeatureEnabledState("playlistManagementButtons", false, config);
	};
	document.addEventListener("yt-action", preparePageDisposeListener);
	void (async () => {
		// Page content (the playlist page's sort menu), not player-owned: stays a generic wait.
		if (
			!(await waitForElement(
				"ytd-playlist-video-list-renderer #sort-filter-menu:not(:empty)",
				2500,
				"optional"
			))
		) {
			return;
		}
		if (isStale()) return;

		function addButtonToPlaylistItems() {
			if (isStale()) return;
			// Creation is gated on the URL too: the playlist rows can outlive the `list` param
			// during a transition, and a button rendered then could never remove anything.
			if (!getPlaylistId()) return;
			const playlistItems = document.querySelectorAll(
				`${PLAYLIST_ITEM_SELECTOR}:has(ytd-thumbnail-overlay-time-status-renderer)`
			);
			for (const item of playlistItems) {
				const menu = item.querySelector("#menu");
				if (!menu) {
					continue;
				}

				const removeButton = item.querySelector(`.${REMOVE_BUTTON_CLASS}`);
				const resetButton = item.querySelector(`.${RESET_BUTTON_CLASS}`);
				const hasWatchProgress = getWatchedPercentage(item) > 0;

				if (enable_playlist_remove_button && !removeButton) {
					const removeButton = createActionButton({
						className: `${REMOVE_BUTTON_CLASS} yte-action-button-large`,
						featureName: "playlistManagementButtons",
						icon: playlistTrashIcon,
						iconColor: IsDarkMode() ? "white" : "black",
						onClick: async () => {
							// No playlist context in the URL — nothing to remove.
							const playlistId = getPlaylistId();
							if (!playlistId) return;
							const {
								data: { setVideoId }
							} = item as YTDPlaylistVideoRenderer;
							await removeFromPlaylist(playlistId, [setVideoId]);
							addRemoveAllButton();
						},
						translationError: (translations) =>
							translations.pages.content.features.playlistManagementButtons.extras
								.failedToRemoveVideo,
						translationHover: (translations) =>
							translations.pages.content.features.playlistManagementButtons.extras.removeVideo,
						translationProcessing: (translations) =>
							translations.pages.content.features.playlistManagementButtons.extras.removingVideo
					});
					if (item.querySelector(`.${REMOVE_BUTTON_CLASS}`)) continue;
					removeButton.style.verticalAlign = "top";
					if (isStale()) return;
					menu.prepend(removeButton);
				}

				if (enable_playlist_reset_button && !resetButton && hasWatchProgress) {
					const resetButton = createActionButton({
						className: `${RESET_BUTTON_CLASS} yte-action-button-large`,
						featureName: "playlistManagementButtons",
						icon: playlistUndoIcon,
						iconColor: IsDarkMode() ? "white" : "black",
						onClick: async () => {
							const row = item as YTDPlaylistVideoRenderer;
							const videoId = row.data?.videoId || row.playlistVideoId;
							if (!videoId) throw new Error("Could not identify the playlist video");
							await removeFromHistory(videoId);
							// The count reads the thumbnail overlays, so this row has to lose its
							// overlay before the recount or the button would still count it. Recount
							// directly afterwards so the button returns with the remaining watched
							// videos. YouTube re-renders the row a beat later and can restore that
							// overlay from its stale playlist data, which the progress observer then
							// catches with another recount.
							getThumbnailOverlay(item)?.remove();
							resetButton.remove();
							addRemoveAllButton();
						},
						translationError: (translations) =>
							translations.pages.content.features.playlistManagementButtons.extras
								.failedToMarkAsUnwatched,
						translationHover: (translations) =>
							translations.pages.content.features.playlistManagementButtons.extras.markAsUnwatched,
						translationProcessing: (translations) =>
							translations.pages.content.features.playlistManagementButtons.extras
								.markingAsUnwatched
					});
					if (item.querySelector(`.${RESET_BUTTON_CLASS}`)) continue;
					resetButton.style.verticalAlign = "top";
					if (enable_playlist_remove_button && removeButton) {
						removeButton.prepend(resetButton);
					} else {
						if (isStale()) return;
						menu.prepend(resetButton);
					}
				}

				Array.from(menu.children).forEach((child) => {
					(child as HTMLElement).style.display = "inline-flex";
				});
			}
		}

		function addRemoveAllButton() {
			if (!enable_remove_all_watched_button) return;
			// Same URL gate as the per-item buttons: its click needs a playlist id to work.
			if (!getPlaylistId()) return;

			const header = document.querySelector<HTMLElement>(CHIP_BAR_VIEW_MODEL_HEADER_SELECTOR);
			if (!header) return;

			const existingButton = document.getElementById(REMOVE_ALL_BUTTON_ID);
			if (existingButton instanceof HTMLButtonElement && existingButton.disabled) {
				return;
			}

			const playlistItems = document.querySelectorAll(PLAYLIST_ITEM_SELECTOR);
			let watchedCount = 0;
			playlistItems.forEach((item) => {
				const timeStatus = item.querySelector("ytd-thumbnail-overlay-time-status-renderer");
				if (!timeStatus) return;

				const progressWidth = getWatchedPercentage(item);
				if (progressWidth === 100) {
					watchedCount++;
				}
			});

			if (watchedCount === 0) {
				removeAllButton?.remove();
				return;
			}

			const text = window.i18nextInstance.t(
				(translations) =>
					translations.pages.content.features.playlistManagementButtons.extras[
						watchedCount === 1 ? "removeAllWatchedVideo" : "removeAllWatchedVideos"
					],
				{ count: watchedCount }
			);
			if (isStale()) return;
			const trashIcon = createIconSvg(playlistTrashIcon, {
				size: 12,
				style: { marginRight: "12px", verticalAlign: "middle" }
			});
			if (existingButton) {
				existingButton.replaceChildren(trashIcon, text);
				return;
			}

			const button = document.createElement("button");
			button.id = REMOVE_ALL_BUTTON_ID;
			button.className = REMOVE_ALL_BUTTON_ID;
			button.replaceChildren(trashIcon, text);
			removeAllButton = button;

			removeAllButton.onclick = async () => {
				const button = removeAllButton;
				if (!button) return;
				// No playlist context in the URL — bail before the button enters its "removing" state.
				const playlistId = getPlaylistId();
				if (!playlistId) return;

				const { title: originalTitle } = button;
				button.disabled = true;
				button.textContent = window.i18nextInstance.t(
					(translations) =>
						translations.pages.content.features.playlistManagementButtons.extras
							.removingWatchedVideos
				);

				try {
					const playlistId = getPlaylistId()!;
					const watchedSetVideoIds = Array.from(
						document.querySelectorAll<YTDPlaylistVideoRenderer>(PLAYLIST_ITEM_SELECTOR)
					)
						.filter((item) => getWatchedPercentage(item) === 100)
						.map((item) => item.data.setVideoId);

					await removeFromPlaylist(playlistId, watchedSetVideoIds);
				} catch (error) {
					console.error("Failed to remove watched videos:", error);
				} finally {
					button.disabled = false;
					button.title = originalTitle;
					addRemoveAllButton();
				}
			};

			header.appendChild(removeAllButton);
		}

		function observePlaylist() {
			if (playlistUnsubscribeBus) {
				return;
			}

			addButtonToPlaylistItems();
			addRemoveAllButton();
			if (isStale()) return;
			const container = document.querySelector("ytd-playlist-video-list-renderer");
			if (container) {
				/**
				 * Two deltas from the direct observer this replaces, both needed to keep the old
				 * convergence behaviour: "*" re-runs the passes for any insertion under the list, not
				 * only item-shaped ones, and the trailing debounce restores the batching the shared bus
				 * gives up by answering per mutation record. Without the debounce a scroll burst
				 * interleaves hundreds of async passes over the same rows, and rows rebuilt mid-burst
				 * never end up with their buttons.
				 */
				playlistUnsubscribeBus = subscribeToDomMutations(
					"*",
					() => {
						if (isStale() || passesDebounce) return;
						passesDebounce = setTimeout(() => {
							passesDebounce = null;
							if (isStale()) return;
							addButtonToPlaylistItems();
							addRemoveAllButton();
						}, 100);
					},
					{ parent: container }
				);
			}
			observeRowProgressForRemoveAll();
		}
		/**
		 * The count reads each row's progress-bar style, and the list observer above only sees
		 * *added* nodes under the list renderer, so a progress update that mutates an existing
		 * bar in place never reaches the recount through that observer. Watching the bars'
		 * style attribute closes that gap without widening the (hot) list observer to the whole
		 * page.
		 */
		function observeRowProgressForRemoveAll() {
			if (progressUnsubscribeBus) return;
			let debounced: Nullable<ReturnType<typeof setTimeout>> = null;
			progressUnsubscribeBus = subscribeToDomMutations(
				THUMBNAIL_PROGRESS_BAR_SELECTORS.join(", "),
				() => {
					if (isStale() || debounced) return;
					debounced = setTimeout(() => {
						debounced = null;
						if (isStale()) return;
						addRemoveAllButton();
					}, 100);
				},
				{ attributeFilter: ["style"], parent: document.body }
			);
		}

		const {
			removeAllButton: { enabled: enable_remove_all_watched_button },
			removeButton: { enabled: enable_playlist_remove_button },
			resetButton: { enabled: enable_playlist_reset_button }
		} = config;

		observePlaylist();
	})();
}

export default createFeature({
	...metadata,
	onConfigChange: (config) => {
		cleanupPlaylistManagementButtons();
		setupPlaylistManagementButtons(config);
	},
	onDisable: cleanupPlaylistManagementButtons,
	onEnable: (config) => {
		// A reconcile hands this feature onConfigChange before onEnable when one write both
		// changes the config and switches the feature on, so a setup can already be live here.
		// Tearing it down first keeps setupGeneration and the live subscription in step:
		// observePlaylist refuses to attach while one is registered, and the generation bump
		// inside setup would otherwise strand the subscription the earlier setup left behind.
		cleanupPlaylistManagementButtons();
		setupPlaylistManagementButtons(config);
	},
	onLanguageChange: () => {
		if (removeAllButton) {
			const playlistItems = document.querySelectorAll(PLAYLIST_ITEM_SELECTOR);
			let watchedCount = 0;
			playlistItems.forEach((item) => {
				if (getWatchedPercentage(item) === 100) watchedCount++;
			});
			if (watchedCount === 0) {
				removeAllButton.remove();
			} else {
				const text = window.i18nextInstance.t(
					(translations) =>
						translations.pages.content.features.playlistManagementButtons.extras[
							watchedCount === 1 ? "removeAllWatchedVideo" : "removeAllWatchedVideos"
						],
					{ count: watchedCount }
				);
				if (removeAllButton) {
					removeAllButton.replaceChildren(
						createIconSvg(playlistTrashIcon, {
							size: 12,
							style: { marginRight: "12px", verticalAlign: "middle" }
						}),
						text
					);
				}
			}
		}
		for (const item of document.querySelectorAll<HTMLElement>(PLAYLIST_ITEM_SELECTOR)) {
			const removeBtn = item.querySelector(`.${REMOVE_BUTTON_CLASS}`);
			const resetBtn = item.querySelector(`.${RESET_BUTTON_CLASS}`);
			if (removeBtn instanceof HTMLElement) {
				removeBtn.title = window.i18nextInstance.t(
					(translations) =>
						translations.pages.content.features.playlistManagementButtons.extras.removeVideo
				);
			}
			if (resetBtn instanceof HTMLElement) {
				resetBtn.title = window.i18nextInstance.t(
					(translations) =>
						translations.pages.content.features.playlistManagementButtons.extras.markAsUnwatched
				);
			}
		}
	},
	onNavigate: () => {
		cleanupPlaylistManagementButtons();
		setupPlaylistManagementButtons(registry.getConfig("playlistManagementButtons"));
	}
});
