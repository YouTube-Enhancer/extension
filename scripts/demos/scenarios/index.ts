import { type DemoScenario, flattenFeatureDemos } from "../types";
import { audioOriginal } from "./audioOriginal";
import { autoAmbient } from "./autoAmbient";
import { autoDisableAutoplay } from "./autoDisableAutoplay";
import { autoDisableCaptions } from "./autoDisableCaptions";
import { autoEnableCaptions } from "./autoEnableCaptions";
import { automaticallyShowMoreVideosOnEndScreen } from "./automaticallyShowMoreVideosOnEndScreen";
import { automaticTheaterMode } from "./automaticTheaterMode";
import { autoMaximize } from "./autoMaximize";
import { autoTransferFocus } from "./autoTransferFocus";
import { blockNumberKeySeeking } from "./blockNumberKeySeeking";
import { copyTimestampUrlButton } from "./copyTimestampUrlButton";
import { customCSS } from "./customCSS";
import { customFontFamily } from "./customFontFamily";
import { customSeek } from "./customSeek";
import { deepDarkCSS } from "./deepDarkCSS";
import { deepDarkPresetStills } from "./deepDarkPresetStills";
import { disableGuideDragOverPlayerControls } from "./disableGuideDragOverPlayerControls";
import { disableVideoPreviews } from "./disableVideoPreviews";
import { flipVideoHorizontal } from "./flipVideoHorizontal";
import { flipVideoVertical } from "./flipVideoVertical";
import { forwardRewindButtons } from "./forwardRewindButtons";
import { globalVolume } from "./globalVolume";
import { hideArtificialIntelligence } from "./hideArtificialIntelligence";
import { hideAutoplayButton } from "./hideAutoplayButton";
import { hideEndScreenCards } from "./hideEndScreenCards";
import { hideEndScreenCardsButton } from "./hideEndScreenCardsButton";
import { hideEndscreenRecommendedVideos } from "./hideEndscreenRecommendedVideos";
import { hideFullscreenButton } from "./hideFullscreenButton";
import { hideLiveStreamChat } from "./hideLiveStreamChat";
import { hideMembersOnlyVideos } from "./hideMembersOnlyVideos";
import { hideNewBadge } from "./hideNewBadge";
import { hideNextButton } from "./hideNextButton";
import { hideOfficialArtistVideosFromHomePage } from "./hideOfficialArtistVideosFromHomePage";
import { hidePaidPromotionBanner } from "./hidePaidPromotionBanner";
import { hidePlayables } from "./hidePlayables";
import { hidePlaylistRecommendations } from "./hidePlaylistRecommendations";
import { hidePlaylistsFromHomePage } from "./hidePlaylistsFromHomePage";
import { hidePosts } from "./hidePosts";
import { hideScrollBar } from "./hideScrollBar";
import { hideShorts } from "./hideShorts";
import { hideSidebarRecommendedVideos } from "./hideSidebarRecommendedVideos";
import { hideTranslateComment } from "./hideTranslateComment";
import { hideVideoDuration } from "./hideVideoDuration";
import { keywordBlocklist } from "./keywordBlocklist";
import { loopButton } from "./loopButton";
import { markUnwatched } from "./markUnwatched";
import { maximizePlayerButton } from "./maximizePlayerButton";
import { miniPlayer } from "./miniPlayer";
import { miniPlayerButton } from "./miniPlayerButton";
import { monoToStereoButton } from "./monoToStereo";
import { openTranscript } from "./openTranscript";
import { pauseBackgroundPlayers } from "./pauseBackgroundPlayers";
import { pauseUntilClick } from "./pauseUntilClick";
import { playbackSpeedBoostGesture } from "./playbackSpeedBoostGesture";
import { playbackSpeedButtons } from "./playbackSpeedButtons";
import { playerQuality } from "./playerQuality";
import { playerSpeed } from "./playerSpeed";
import { playlistLength } from "./playlistLength";
import { playlistReverseButton } from "./playlistReverseButton";
import { preferPremiumBitrate } from "./preferPremiumBitrate";
import { preferredAudioLanguage } from "./preferredAudioLanguage";
import { remainingTime } from "./remainingTime";
import { rememberVolume } from "./rememberVolume";
import { removeAllWatchedVideosButton } from "./removeAllWatchedVideosButton";
import { removeRedirect } from "./removeRedirect";
import { removeVideo } from "./removeVideo";
import { restoreFullscreenScrolling } from "./restoreFullscreenScrolling";
import { saveToWatchLater } from "./saveToWatchLater";
import { screenshotButton } from "./screenshotButton";
import { scrollWheelSpeedButtonControl } from "./scrollWheelSpeedButtonControl";
import { scrollWheelSpeedControl } from "./scrollWheelSpeedControl";
import { scrollWheelVolumeControl } from "./scrollWheelVolumeControl";
import { seekbarHeight } from "./seekbarHeight";
import { settingsOnHover } from "./settingsOnHover";
import { shareShortener } from "./shareShortener";
import { sharpCorners } from "./sharpCorners";
import { shortsAutoScroll } from "./shortsAutoScroll";
import { showControlsWhileScrubbing } from "./showControlsWhileScrubbing";
import { showExactUploadDate } from "./showExactUploadDate";
import { showFullChapterTitleOnHover } from "./showFullChapterTitleOnHover";
import { stableVolume } from "./stableVolume";
import { timestampPeek } from "./timestampPeek";
import { videoHistory } from "./videoHistory";
import { videosPerRow } from "./videosPerRow";
import { volumeBoost } from "./volumeBoost";

/**
 * Every scenario `pnpm demos` records, in run order.
 *
 * Keep this list explicit — no glob magic: tsx has no Vite `import.meta.glob`,
 * and a hand-registered list is the type check that a scenario file actually
 * got wired up.
 *
 * customCSS recorded for real from 2026-12-25: its home-page in-page mock
 * (`CustomCssShortsDemo`) stopped matching YouTube's Shorts DOM and was
 * retired on the website in favor of this recording.
 *
 * hide-posts and hide-on-watch-pages were attempted with patient v2
 * scenarios (10-screen feed scan / 7 s rail wait per maintainer steering
 * that SKIP requires certainty) and fell back with observed reasons — both
 * were recorded as C rows with those reasons; restore = re-add the scenario and
 * re-attempt when the content returns.
 *
 * hide-posts is absent for the opposite reason:
 * the current home fixture has no Posts shelf — selector
 * `ytd-rich-section-renderer:has([is-post])` never rendered in 30 s, so the
 * scenario recorded a no-op. Row marked SKIP with that reason;
 * restore only if the feed reliably shows posts again.
 *
 * hide-playlist-recommendations and hide-playlists-from-the-home-page were
 * recorded (2026-12-12) but fell back to C: every generated selector
 * matched ZERO elements on every fixture probed (uploads playlist, Watch
 * Later, home top + six screens scrolled) — the body class applies but
 * there is nothing on screen for it to hide. Restore = re-add the
 * scenarios when a fixture or feed actually carries playlist-recommendation
 * sections or `yt-collection-thumbnail-view-model` tiles (staging an owned
 * collection is an option, but home curation is not guaranteed to surface
 * it).
 *
 * skipContinueWatching has no scenario: a live probe (2026-12-12) showed
 * the "Video is paused. Continue watching?" prompt never renders under
 * the obvious triggers (pause in place 6 s, leave-and-return 12 s on the
 * auth profile) and no youthere element ever attaches — the feature's
 * only observable is a handler patch, which no video can show. Restore =
 * add a scenario when a reproducible prompt trigger exists.
 *
 * shortsAutoScroll keeps its scenario and now sets `skipPlaybackCheck`:
 * the shorts fixture's renderer accepts the page but a real `play()`
 * never settles (maintainer-observed: the video never starts, and the
 * pending promise hung the run until killed) — while the feature's
 * mechanism runs on synthetic timeupdates a paused-but-loaded player
 * serves fine. Restore of full playback = drop the flag when shorts
 * plays in this environment.
 */
export const scenarios: DemoScenario[] = flattenFeatureDemos([
	// Original home-page demos
	scrollWheelVolumeControl,
	scrollWheelSpeedControl,
	screenshotButton,
	playerQuality,
	deepDarkCSS,
	hideScrollBar,
	hideShorts,
	// High-visibility batch
	automaticTheaterMode,
	copyTimestampUrlButton,
	flipVideoHorizontal,
	playerSpeed,
	forwardRewindButtons,
	keywordBlocklist,
	maximizePlayerButton,
	playlistLength,
	// Second batch
	loopButton,
	playlistReverseButton,
	flipVideoVertical,
	playbackSpeedButtons,
	videosPerRow,
	shareShortener,
	hideSidebarRecommendedVideos,
	// AUTH round-trips (requiresAuth; account writes that undo themselves)
	saveToWatchLater,
	markUnwatched,
	removeVideo,
	// Two-phase local proof
	videoHistory,
	// auto* family
	autoMaximize,
	autoDisableAutoplay,
	autoDisableCaptions,
	autoEnableCaptions,
	autoAmbient,
	// Interactions
	openTranscript,
	settingsOnHover,
	timestampPeek,
	// Player controls
	customSeek,
	globalVolume,
	volumeBoost,
	miniPlayer,
	miniPlayerButton,
	// Final video batch
	audioOriginal,
	monoToStereoButton,
	preferredAudioLanguage,
	playbackSpeedBoostGesture,
	// Hide features (subject present → enable → vanish on camera)
	hideAutoplayButton,
	hideFullscreenButton,
	hideNextButton,
	hideTranslateComment,
	hideVideoDuration,
	hidePosts,
	hideArtificialIntelligence,
	hideLiveStreamChat,
	hidePlaylistRecommendations,
	// Before → after transitions (the still could not show the change)
	customFontFamily,
	customCSS,
	remainingTime,
	sharpCorners,
	// Endscreen family (reach the video's end, gate the cards)
	automaticallyShowMoreVideosOnEndScreen,
	hideEndScreenCards,
	hideEndscreenRecommendedVideos,
	hideEndScreenCardsButton,
	// Focus, volume memory, fullscreen scrolling
	autoTransferFocus,
	rememberVolume,
	restoreFullscreenScrolling,
	// Second tab takes playback: the recorded tab freezes on camera
	pauseBackgroundPlayers,
	// Shorts: a finished short advances the feed (synthetic progress —
	// real playback is not required, see skipPlaybackCheck)
	shortsAutoScroll,
	// Content-dependent hides: subject scanned in setup, proven in frame
	hideMembersOnlyVideos,
	hideOfficialArtistVideosFromHomePage,
	hidePaidPromotionBanner,
	hidePlayables,
	// New features (record after release: their siteKeys validate at emit)
	seekbarHeight,
	disableGuideDragOverPlayerControls,
	showExactUploadDate,
	disableVideoPreviews,
	scrollWheelSpeedButtonControl,
	hideNewBadge,
	showFullChapterTitleOnHover,
	stableVolume,
	pauseUntilClick,
	showControlsWhileScrubbing,
	// Demo-media completion batch: interaction demos and content-conditional hides
	blockNumberKeySeeking,
	hidePlaylistsFromHomePage,
	removeRedirect,
	// Auth-profile demos (recorded locally with the auth profile, never in CI):
	// Watch Later's chip bar host, and a Premium account's paygated formats.
	removeAllWatchedVideosButton,
	preferPremiumBitrate,
	// One still per Deep Dark preset (Custom excluded: it has no fixed look)
	...deepDarkPresetStills
]);
