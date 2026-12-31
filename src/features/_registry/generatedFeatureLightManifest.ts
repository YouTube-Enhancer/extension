// GENERATED FILE — do not edit by hand.
// Source of truth: each feature's index.metadata.ts
// Regenerate: pnpm run lint:manifest -- --write (or pnpm run build:pre)
// Check: pnpm run lint:manifest (also runs in lint, typecheck, and pre-commit)

import type { FeatureKeys } from "@/src/features/_registry/types";

export type FeatureLightManifest = {
	defaults: Partial<Record<FeatureKeys, unknown>>;
	featureIds: readonly FeatureKeys[];
	stateFeatureIds: readonly FeatureKeys[];
};

export const featureLightManifest = {
	defaults: {
		automaticallyDisableAmbientMode: {
			enabled: false
		},
		automaticallyDisableAutoPlay: {
			disableStreamAutoplay: true,
			enabled: false
		},
		automaticallyDisableClosedCaptions: {
			enabled: false
		},
		automaticallyEnableClosedCaptions: {
			enabled: false
		},
		automaticallyMaximizePlayer: {
			enabled: false
		},
		automaticallyShowMoreVideosOnEndScreen: {
			enabled: false
		},
		automaticTheaterMode: {
			enabled: false
		},
		autoTransferFocus: {
			enabled: false
		},
		blockNumberKeySeeking: {
			enabled: false
		},
		convertShortsToRegularVideo: {
			enabled: false
		},
		copyTimestampUrlButton: {
			button: {
				enabled: false,
				fullscreenPlacement: "same",
				placement: "player_controls_right"
			}
		},
		customCSS: {
			code: "",
			enabled: false
		},
		customFontFamily: {
			enabled: false,
			fontFamily: "Arial, sans-serif"
		},
		customSeekDuration: {
			enabled: false,
			jumpBy: 10
		},
		deepDarkCSS: {
			colors: {
				colorShadow: "#383c4a4d",
				dimmerText: "#cccccc",
				hoverBackground: "#4e5467",
				mainBackground: "#22242d",
				mainColor: "#367bf0",
				mainText: "#eeeeee",
				secondBackground: "#242730"
			},
			enabled: false,
			preset: "Deep-Dark"
		},
		defaultSubtitleSize: {
			enabled: false,
			size: "100%"
		},
		defaultToOriginalAudioTrack: {
			enabled: false
		},
		disableDoubleClickFullscreen: {
			enabled: false
		},
		disableGuideDragOverPlayerControls: {
			enabled: false
		},
		disableVideoPreviews: {
			enabled: false
		},
		doubleClickLikeShorts: {
			enabled: false
		},
		flipVideoButtons: {
			buttons: {
				flipVideoHorizontalButton: {
					enabled: false,
					fullscreenPlacement: "same",
					placement: "player_controls_right"
				},
				flipVideoVerticalButton: {
					enabled: false,
					fullscreenPlacement: "same",
					placement: "player_controls_right"
				}
			}
		},
		forwardRewindButtons: {
			button: {
				enabled: false,
				fullscreenPlacement: "same",
				placement: "player_controls_right"
			},
			time: 5
		},
		globalVolume: {
			enabled: false,
			volume: 25
		},
		hideArtificialIntelligence: {
			enabled: false
		},
		hideAutoplayButton: {
			enabled: false
		},
		hideEndScreenCards: {
			enabled: false
		},
		hideEndScreenCardsButton: {
			button: {
				enabled: false,
				fullscreenPlacement: "same",
				placement: "player_controls_right"
			}
		},
		hideEndscreenRecommendedVideos: {
			enabled: false
		},
		hideFullscreenButton: {
			enabled: false
		},
		hideLiveStreamChat: {
			enabled: false,
			mode: "always"
		},
		hideMembersOnlyVideos: {
			enabled: false
		},
		hideNewBadge: {
			enabled: false
		},
		hideNextButton: {
			enabled: false
		},
		hideOfficialArtistVideosFromHomePage: {
			enabled: false
		},
		hidePaidPromotionBanner: {
			enabled: false
		},
		hidePlayables: {
			enabled: false
		},
		hidePlayButtonTooltip: {
			enabled: false
		},
		hidePlaylistRecommendations: {
			enabled: false
		},
		hidePlaylistRecommendationsFromHomePage: {
			enabled: false
		},
		hidePosts: {
			enabled: false
		},
		hideScrollBar: {
			enabled: false
		},
		hideShorts: {
			channel: {
				enabled: false
			},
			home: {
				enabled: false
			},
			search: {
				enabled: false
			},
			sidebar: {
				enabled: false
			},
			subscriptions: {
				enabled: false
			},
			videos: {
				enabled: false
			}
		},
		hideSidebarRecommendedVideos: {
			enabled: false,
			expandPlayer: false
		},
		hideTranslateComment: {
			enabled: false
		},
		hideVideoDuration: {
			enabled: false
		},
		hideWatchedVideos: {
			enabled: false,
			excludeMusicVideos: true,
			minWatchedPercent: 95,
			shownThreshold: 0
		},
		keepScrubPreviewsVisible: {
			enabled: false
		},
		keywordBlocklist: {
			enabled: false,
			keywords: ""
		},
		loopButton: {
			button: {
				enabled: false,
				fullscreenPlacement: "same",
				placement: "feature_menu"
			}
		},
		maximizePlayerButton: {
			button: {
				enabled: false,
				fullscreenPlacement: "same",
				placement: "feature_menu"
			}
		},
		miniPlayer: {
			defaultPosition: "bottom_right",
			defaultSize: "400x225",
			enabled: false
		},
		miniPlayerButton: {
			button: {
				enabled: false,
				fullscreenPlacement: "player_controls_right",
				placement: "below_player"
			}
		},
		monoToStereoButton: {
			button: {
				enabled: false,
				fullscreenPlacement: "same",
				placement: "player_controls_left"
			},
			enableByDefault: false
		},
		openTranscriptButton: {
			button: {
				enabled: false,
				fullscreenPlacement: "same",
				placement: "feature_menu"
			}
		},
		openYouTubeSettingsOnHover: {
			enabled: false
		},
		pauseBackgroundPlayers: {
			enabled: false
		},
		pauseUntilClick: {
			enabled: false
		},
		playbackHoldSpeed: {
			enabled: false,
			holdSpeed: 2
		},
		playbackSpeedBoostGesture: {
			enabled: false,
			speed: 0.25
		},
		playbackSpeedButtons: {
			button: {
				enabled: false,
				fullscreenPlacement: "same",
				placement: "player_controls_left"
			},
			resetButton: {
				enabled: true
			},
			speed: 0.25
		},
		playerQuality: {
			enabled: false,
			fallbackStrategy: "lower",
			fpsPreference: "default",
			preferPremium: false,
			quality: "hd1080"
		},
		playerSpeed: {
			channelSpeeds: "",
			enabled: false,
			musicSpeed: 0,
			shortsSpeed: 0,
			speed: 1
		},
		playlistLength: {
			enabled: false,
			lengthGetMethod: "api",
			watchTimeGetMethod: "youtube"
		},
		playlistManagementButtons: {
			removeAllButton: {
				enabled: false
			},
			removeButton: {
				enabled: false
			},
			resetButton: {
				enabled: false
			}
		},
		playlistReverseButton: {
			enabled: false
		},
		preferredAudioLanguage: {
			allowAutoDubbed: false,
			enabled: false,
			languages: ""
		},
		remainingTime: {
			enabled: false
		},
		rememberVolume: {
			enabled: false
		},
		removeRedirect: {
			enabled: false
		},
		restoreFullscreenScrolling: {
			enabled: false
		},
		saveToWatchLaterButton: {
			enabled: false
		},
		screenshotButton: {
			button: {
				enabled: false,
				fullscreenPlacement: "same",
				placement: "player_controls_left"
			},
			dateFormat: "iso",
			filename: "Screenshot-{video id}-{date}",
			format: "png",
			saveAs: "file",
			saveDir: "",
			timestampFormat: "auto",
			timestampSeparator: "auto"
		},
		scrollWheelSpeedButtonControl: {
			enabled: false,
			step: 0.25
		},
		scrollWheelSpeedControl: {
			enabled: false,
			holdModifierKey: true,
			modifierKey: "altKey",
			steps: 0.25
		},
		scrollWheelVolumeControl: {
			enabled: false,
			holdModifierKey: false,
			holdRightClick: false,
			modifierKey: "ctrlKey",
			steps: 5
		},
		seekbarHeight: {
			enabled: false,
			height: 30,
			hideThumb: true
		},
		shareShortener: {
			enabled: false
		},
		sharpCorners: {
			enabled: false
		},
		shortsAutoScroll: {
			enabled: false
		},
		showControlsWhileScrubbing: {
			enabled: false
		},
		showExactUploadDate: {
			enabled: false
		},
		showFullChapterTitleOnHover: {
			enabled: false
		},
		skipContinueWatching: {
			enabled: false
		},
		stableVolume: {
			enabled: false,
			mode: "off"
		},
		stopShortsAtEnd: {
			enabled: false
		},
		timestampPeek: {
			enabled: false
		},
		videoHistory: {
			enabled: false,
			resumeType: "prompt"
		},
		videosPerRow: {
			enabled: false,
			videosPerRow: 4
		},
		volumeBoost: {
			amount: 5,
			button: {
				fullscreenPlacement: "same",
				placement: "player_controls_left"
			},
			enabled: false,
			mode: "global"
		}
	} as Partial<Record<FeatureKeys, unknown>>,
	featureIds: [
		"autoTransferFocus",
		"automaticTheaterMode",
		"automaticallyDisableAmbientMode",
		"automaticallyDisableAutoPlay",
		"automaticallyDisableClosedCaptions",
		"automaticallyEnableClosedCaptions",
		"automaticallyMaximizePlayer",
		"automaticallyShowMoreVideosOnEndScreen",
		"blockNumberKeySeeking",
		"convertShortsToRegularVideo",
		"copyTimestampUrlButton",
		"customCSS",
		"customFontFamily",
		"customSeekDuration",
		"deepDarkCSS",
		"defaultSubtitleSize",
		"defaultToOriginalAudioTrack",
		"disableDoubleClickFullscreen",
		"disableGuideDragOverPlayerControls",
		"disableVideoPreviews",
		"doubleClickLikeShorts",
		"flipVideoButtons",
		"forwardRewindButtons",
		"globalVolume",
		"hideArtificialIntelligence",
		"hideAutoplayButton",
		"hideEndScreenCards",
		"hideEndScreenCardsButton",
		"hideEndscreenRecommendedVideos",
		"hideFullscreenButton",
		"hideLiveStreamChat",
		"hideMembersOnlyVideos",
		"hideNewBadge",
		"hideNextButton",
		"hideOfficialArtistVideosFromHomePage",
		"hidePaidPromotionBanner",
		"hidePlayButtonTooltip",
		"hidePlayables",
		"hidePlaylistRecommendations",
		"hidePlaylistRecommendationsFromHomePage",
		"hidePosts",
		"hideScrollBar",
		"hideShorts",
		"hideSidebarRecommendedVideos",
		"hideTranslateComment",
		"hideVideoDuration",
		"hideWatchedVideos",
		"keepScrubPreviewsVisible",
		"keywordBlocklist",
		"loopButton",
		"maximizePlayerButton",
		"miniPlayer",
		"miniPlayerButton",
		"monoToStereoButton",
		"openTranscriptButton",
		"openYouTubeSettingsOnHover",
		"pauseBackgroundPlayers",
		"pauseUntilClick",
		"playbackHoldSpeed",
		"playbackSpeedBoostGesture",
		"playbackSpeedButtons",
		"playerQuality",
		"playerSpeed",
		"playlistLength",
		"playlistManagementButtons",
		"playlistReverseButton",
		"preferredAudioLanguage",
		"remainingTime",
		"rememberVolume",
		"removeRedirect",
		"restoreFullscreenScrolling",
		"saveToWatchLaterButton",
		"screenshotButton",
		"scrollWheelSpeedButtonControl",
		"scrollWheelSpeedControl",
		"scrollWheelVolumeControl",
		"seekbarHeight",
		"shareShortener",
		"sharpCorners",
		"shortsAutoScroll",
		"showControlsWhileScrubbing",
		"showExactUploadDate",
		"showFullChapterTitleOnHover",
		"skipContinueWatching",
		"stableVolume",
		"stopShortsAtEnd",
		"timestampPeek",
		"videoHistory",
		"videosPerRow",
		"volumeBoost"
	],
	stateFeatureIds: [
		"hideWatchedVideos",
		"maximizePlayerButton",
		"miniPlayer",
		"playerSpeed",
		"playlistReverseButton",
		"rememberVolume",
		"showExactUploadDate",
		"videoHistory"
	]
} as const satisfies FeatureLightManifest;

export const {
	defaults: featureLightDefaults,
	featureIds: featureLightFeatureIds,
	stateFeatureIds: featureLightStateFeatureIds
} = featureLightManifest;
