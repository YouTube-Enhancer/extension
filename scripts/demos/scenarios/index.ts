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
import { comfyDefaults } from "./comfyDefaults";
import { convertShortsToRegularVideo } from "./convertShortsToRegularVideo";
import { copyTimestampUrlButton } from "./copyTimestampUrlButton";
import { customCSS } from "./customCSS";
import { customFontFamily } from "./customFontFamily";
import { customSeek } from "./customSeek";
import { deepDarkCSS } from "./deepDarkCSS";
import { deepDarkPresetStills } from "./deepDarkPresetStills";
import { defaultSubtitleSize } from "./defaultSubtitleSize";
import { disableDoubleClickFullscreen } from "./disableDoubleClickFullscreen";
import { disableGuideDragOverPlayerControls } from "./disableGuideDragOverPlayerControls";
import { disableVideoPreviews } from "./disableVideoPreviews";
import { doubleClickLikeShorts } from "./doubleClickLikeShorts";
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
import { hidePlayButtonTooltip } from "./hidePlayButtonTooltip";
import { hidePlaylistRecommendations } from "./hidePlaylistRecommendations";
import { hidePlaylistsFromHomePage } from "./hidePlaylistsFromHomePage";
import { hidePosts } from "./hidePosts";
import { hideScrollBar } from "./hideScrollBar";
import { hideShorts } from "./hideShorts";
import { hideSidebarRecommendedVideos } from "./hideSidebarRecommendedVideos";
import { hideTranslateComment } from "./hideTranslateComment";
import { hideVideoDuration } from "./hideVideoDuration";
import { hideWatchedVideos } from "./hideWatchedVideos";
import { keepScrubPreviewsVisible } from "./keepScrubPreviewsVisible";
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
import { playbackHoldSpeed } from "./playbackHoldSpeed";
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
import { skipContinueWatching } from "./skipContinueWatching";
import { stableVolume } from "./stableVolume";
import { stopShortsAtEnd } from "./stopShortsAtEnd";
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
 * Content-dependent subjects are declared as capabilities (see
 * `subjectCapabilities.ts`): the infra stages them with bounded generic
 * scans and reports a named BLOCKED verdict when the account/pages cannot
 * satisfy one. hidePosts declares `communityPostShelf` (home-only feature;
 * the signed-in home feed has served no posts shelf in the probed screens).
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
 * skipContinueWatching declares the `continueWatchingPrompt` capability:
 * live probes (2026-12-12; 2026-12-28, 12-20 s pauses) never rendered the
 * "Video is paused. Continue watching?" prompt nor any youthere element,
 * so the clip reports BLOCKED until a prompt trigger exists at demo
 * timescales. Its `run` proves the handler patch the E2E spec asserts.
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
	defaultSubtitleSize,
	hideScrollBar,
	hideShorts,
	// High-visibility batch
	automaticTheaterMode,
	copyTimestampUrlButton,
	flipVideoHorizontal,
	playerSpeed,
	forwardRewindButtons,
	keepScrubPreviewsVisible,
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
	doubleClickLikeShorts,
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
	playbackHoldSpeed,
	playbackSpeedBoostGesture,
	// Hide features (subject present → enable → vanish on camera)
	hideAutoplayButton,
	hideFullscreenButton,
	hideNextButton,
	hideTranslateComment,
	hideVideoDuration,
	hideWatchedVideos,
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
	// Shorts: a finished short advances the feed or holds its last frame
	// (synthetic progress, see skipPlaybackCheck), plus the home-click
	// conversion into the regular player
	shortsAutoScroll,
	stopShortsAtEnd,
	convertShortsToRegularVideo,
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
	hidePlayButtonTooltip,
	disableDoubleClickFullscreen,
	// Demo-media completion batch: interaction demos and content-conditional hides
	blockNumberKeySeeking,
	hidePlaylistsFromHomePage,
	removeRedirect,
	// Auth-profile demos (recorded locally with the auth profile, never in CI):
	// Watch Later's chip bar host, and a Premium account's paygated formats.
	removeAllWatchedVideosButton,
	preferPremiumBitrate,
	skipContinueWatching,
	// Settings-action clip (#512): the Comfy defaults preset is not a feature
	comfyDefaults,
	// One still per Deep Dark preset (Custom excluded: it has no fixed look)
	...deepDarkPresetStills
]);
