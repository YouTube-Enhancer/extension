import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import { extractSectionsFromYouTubeURL, getCurrentVideoId, isShortsPage } from "@/src/utils/url";

import { parseAudioTrack, type ParsedAudioTrack } from "./tracks";

export type AudioTrackSwitcher = {
	/** Restores the track the user was on before the switch. */
	makeRestoreTask: () => () => Promise<boolean>;
	/** Snapshots the current track, once per video, so it can be restored later. */
	makeSaveTask: () => () => Promise<boolean>;
	/** Switches to the track `pick` chooses from the ones the video offers. */
	makeSwitchTask: (
		pick: (tracks: Record<string, unknown>[]) => Nullable<ParsedAudioTrack>
	) => () => Promise<boolean>;
};

/**
 * Saves, switches and restores the player's audio track for one feature. Each feature creates its
 * own, so the track one saved is never restored by another. The tasks are meant for
 * `registry.playerRetry`: each returns false to be retried.
 */
export function createAudioTrackSwitcher(): AudioTrackSwitcher {
	let savedTrack: Nullable<ParsedAudioTrack> = null;
	/**
	 * The video the saved track was read from. An in-page navigation swaps the video without re-running onEnable, and
	 * a track captured for the previous video must never be restored into the one playing now.
	 */
	let savedTrackVideoId: Nullable<string> = null;

	const clearSavedTrack = () => {
		savedTrack = null;
		savedTrackVideoId = null;
	};

	return {
		makeRestoreTask: () => async () => {
			if (!savedTrack) return true;
			const player = getPlayerContainer();
			if (!player || !player.setAudioTrack || !player.getVideoData) return false;
			try {
				const { video_id: playerVideoId } = await player.getVideoData();
				const videoId = resolvePlayerVideoId(playerVideoId);
				if (!videoId) return false;
				// The saved track belongs to another video, so this player has nothing of its own to get back.
				if (videoId !== savedTrackVideoId) {
					clearSavedTrack();
					return true;
				}
				await player.setAudioTrack(savedTrack.track);
				clearSavedTrack();
				return true;
			} catch {
				return false;
			}
		},
		makeSaveTask: () => async () => {
			const player = getPlayerContainer();
			if (!player || !player.getAudioTrack || !player.getVideoData) return false;
			try {
				// Read the id and the track together so both describe the same moment.
				const [{ video_id: playerVideoId }, currentTrack] = await Promise.all([
					player.getVideoData(),
					player.getAudioTrack()
				]);
				const videoId = resolvePlayerVideoId(playerVideoId);
				if (!videoId) return false;
				// Keep the track already saved for this video, replace one saved for any other.
				if (savedTrack && savedTrackVideoId === videoId) return true;
				const current = parseAudioTrack(currentTrack);
				if (!current) return false;
				savedTrack = current;
				savedTrackVideoId = videoId;
				return true;
			} catch {
				return false;
			}
		},
		makeSwitchTask: (pick) => async () => {
			const player = getPlayerContainer();
			if (!player || !player.getAvailableAudioTracks) return false;
			try {
				const target = pick(await player.getAvailableAudioTracks());
				if (!target) return false;
				const current = parseAudioTrack(await player.getAudioTrack());
				if (!current) return false;
				if (target.track.id === current.track.id) return true;
				await player.setAudioTrack(target.track);
				return true;
			} catch {
				return false;
			}
		}
	};
}

function getPlayerContainer(): Nullable<YouTubePlayerDiv> {
	return isShortsPage()
		? document.querySelector<YouTubePlayerDiv>("#shorts-player")
		: document.querySelector<YouTubePlayerDiv>("div#movie_player");
}

/** Returns the video id the URL points at, on watch (?v=), shorts and live pages alike. */
function getUrlVideoId(): Nullable<string> {
	const [section, videoId] = extractSectionsFromYouTubeURL(window.location.href);
	if (section === "live" || section === "shorts") return videoId ?? null;
	return getCurrentVideoId();
}

/**
 * Returns the id of the video the player reports, or null while it still reports the video the page navigated away
 * from: a track read at that point belongs to that previous video.
 */
function resolvePlayerVideoId(playerVideoId: Nullable<string>): Nullable<string> {
	if (!playerVideoId) return null;
	const urlVideoId = getUrlVideoId();
	if (urlVideoId && playerVideoId !== urlVideoId) return null;
	return playerVideoId;
}
