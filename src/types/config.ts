import type { ParseKeys, TFunction, TOptions } from "i18next";

import type EnUS from "@/public/locales/en-US.json.d";
import type { DeepDarkPreset } from "@/src/deepDarkPresets";
import type { FeatureMenuOpenType } from "@/src/features/buttonController/types";
import type { DefaultSubtitleSize } from "@/src/features/defaultSubtitleSize/types";
import type { MiniPlayerPosition, MiniPlayerSize } from "@/src/features/miniPlayer/types";
import type {
	FpsPreference,
	PlayerQualityFallbackStrategy,
	YoutubePlayerQualityLevel
} from "@/src/features/playerQuality/types";
import type {
	PlaylistLengthGetMethod,
	PlaylistWatchTimeGetMethod
} from "@/src/features/playlistLength/types";
import type { ScreenshotFormat, ScreenshotType } from "@/src/features/screenshotButton/types";
import type { StableVolumeMode } from "@/src/features/stableVolume/types";
import type { VideoHistoryResumeType } from "@/src/features/videoHistory/types";
import type { VolumeBoostMode } from "@/src/features/volumeBoost/types";
import type { i18nInstanceType } from "@/src/i18n";
import type { AvailableLocales } from "@/src/i18n/constants";
import type {
	OnScreenDisplayColor,
	OnScreenDisplayPosition,
	OnScreenDisplayType
} from "@/src/ui/OnScreenDisplayManager/types";
import type {
	ScreenshotDateFormat,
	ScreenshotTimestampFormat,
	ScreenshotTimestampSeparator
} from "@/src/utils/format/filenameTemplate";

import type { Path } from "./utility";

export type ExtractButtonFeatureNames<T> =
	T extends `pages.content.features.${infer FeatureName}.button.label`
		? FeatureName
		: T extends `pages.content.features.${infer FeatureName}.buttons.${string}.label`
			? FeatureName
			: never;
export type ExtractButtonNames<T> =
	T extends `pages.content.features.${infer ButtonName}.button.label`
		? ButtonName
		: T extends `pages.content.features.${string}.buttons.${infer ButtonName}.label`
			? ButtonName
			: never;
export const youtubePlayerMaxSpeed = 16;
export const youtubePlayerMinSpeed = 0.07;
export const youtubePlayerSpeedStep = 0.01;
export const modifierKeys = ["altKey", "ctrlKey", "shiftKey"] as const;
export type ModifierKey = (typeof modifierKeys)[number];
export const buttonPlacements = [
	"below_player",
	"feature_menu",
	"player_controls_left",
	"player_controls_right"
] as const;
export type AllButtonNames = Exclude<ExtractButtonNames<TOptionsKeys>, "featureMenu">;
export type ButtonPlacement = (typeof buttonPlacements)[number];
export type FullscreenPlacement = "same" | Exclude<ButtonPlacement, "below_player">;
export const fullscreenPlacements = [
	"same" as const,
	...buttonPlacements.filter(
		(p): p is Exclude<ButtonPlacement, "below_player"> => p !== "below_player"
	)
] satisfies readonly FullscreenPlacement[];
export type DeepDarkCustomThemeColors = {
	colorShadow: string;
	dimmerText: string;
	hoverBackground: string;
	mainBackground: string;
	mainColor: string;
	mainText: string;
	secondBackground: string;
};
export type FeatureButtonId = `yte-feature-${AllButtonNames}-button`;
export type FeatureMenuItemIconId = `yte-${AllButtonNames}-icon`;
export type FeatureMenuItemId = `yte-feature-${AllButtonNames}-menuitem`;
export type FeatureMenuItemLabelId = `yte-${AllButtonNames}-label`;
export type FeatureToMultiButtonMap = {
	[K in MultiButtonFeatureNames]: {
		[Button in keyof EnUS["pages"]["content"]["features"][K]["buttons"]]: "";
	};
};
export type MultiButtonFeatureNames = ExtractButtonFeatureNames<
	`pages.content.features.${string}.buttons.${string}.label` & TOptionsKeys
>;
export type MultiButtonNames = Exclude<AllButtonNames, SingleButtonFeatureNames>;
export type SingleButtonFeatureNames = Exclude<
	ExtractButtonFeatureNames<`pages.content.features.${string}.button.label` & TOptionsKeys>,
	"featureMenu"
>;
export type SingleButtonNames = Exclude<AllButtonNames, MultiButtonNames>;
export type TOptionsKeys = ParseKeys<"en-US", TOptions, undefined>;
export type TSelectFunc = (t: i18nInstanceType["t"]) => string;
export type TSelectorFunc = Parameters<TFunction<"en-US">>[0];
export const buttonNameToSettingName = {
	copyTimestampUrlButton: "copyTimestampUrlButton",
	decreasePlaybackSpeedButton: "playbackSpeedButtons",
	flipVideoHorizontalButton: "flipVideoButtons",
	flipVideoVerticalButton: "flipVideoButtons",
	forwardButton: "forwardRewindButtons",
	hideEndScreenCardsButton: "hideEndScreenCardsButton",
	increasePlaybackSpeedButton: "playbackSpeedButtons",
	loopButton: "loopButton",
	maximizePlayerButton: "maximizePlayerButton",
	miniPlayerButton: "miniPlayerButton",
	monoToStereoButton: "monoToStereoButton",
	openTranscriptButton: "openTranscriptButton",
	resetPlaybackSpeedButton: "playbackSpeedButtons",
	rewindButton: "forwardRewindButtons",
	screenshotButton: "screenshotButton",
	volumeBoostButton: "volumeBoost"
} satisfies Record<AllButtonNames, configurationKeys>;
export type configuration = {
	automaticallyDisableAmbientMode: { enabled: boolean };
	automaticallyDisableAutoPlay: { disableStreamAutoplay: boolean; enabled: boolean };
	automaticallyDisableClosedCaptions: { enabled: boolean };
	automaticallyEnableClosedCaptions: { enabled: boolean };
	automaticallyMaximizePlayer: { enabled: boolean };
	automaticallyShowMoreVideosOnEndScreen: { enabled: boolean };
	automaticTheaterMode: { enabled: boolean };
	autoTransferFocus: { enabled: boolean };
	blockNumberKeySeeking: { enabled: boolean };
	convertShortsToRegularVideo: { enabled: boolean };
	copyTimestampUrlButton: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
	};
	customCSS: { code: string; enabled: boolean };
	customFontFamily: { enabled: boolean; fontFamily: string };
	customSeekDuration: { enabled: boolean; jumpBy: number };
	deepDarkCSS: { colors: DeepDarkCustomThemeColors; enabled: boolean; preset: DeepDarkPreset };
	defaultSubtitleSize: { enabled: boolean; size: DefaultSubtitleSize };
	defaultToOriginalAudioTrack: { enabled: boolean };
	disableDoubleClickFullscreen: { enabled: boolean };
	disableGuideDragOverPlayerControls: { enabled: boolean };
	disableVideoPreviews: { enabled: boolean };
	doubleClickLikeShorts: { enabled: boolean };
	featureMenu: { openType: FeatureMenuOpenType };
	flipVideoButtons: {
		buttons: {
			flipVideoHorizontalButton: {
				enabled: boolean;
				fullscreenPlacement: FullscreenPlacement;
				placement: ButtonPlacement;
			};
			flipVideoVerticalButton: {
				enabled: boolean;
				fullscreenPlacement: FullscreenPlacement;
				placement: ButtonPlacement;
			};
		};
	};
	forwardRewindButtons: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
		time: number;
	};
	globalVolume: {
		enabled: boolean;
		volume: number;
	};
	hideArtificialIntelligence: { enabled: boolean };
	hideAutoplayButton: { enabled: boolean };
	hideEndScreenCards: { enabled: boolean };
	hideEndScreenCardsButton: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
	};
	hideEndscreenRecommendedVideos: { enabled: boolean };
	hideFullscreenButton: { enabled: boolean };
	hideLiveStreamChat: { enabled: boolean; mode: "always" | "fullscreen" };
	hideMembersOnlyVideos: { enabled: boolean };
	hideNewBadge: { enabled: boolean };
	hideNextButton: { enabled: boolean };
	hideOfficialArtistVideosFromHomePage: { enabled: boolean };
	hidePaidPromotionBanner: { enabled: boolean };
	hidePlayables: { enabled: boolean };
	hidePlayButtonTooltip: { enabled: boolean };
	hidePlaylistRecommendations: { enabled: boolean };
	hidePlaylistRecommendationsFromHomePage: { enabled: boolean };
	hidePosts: { enabled: boolean };
	hideScrollBar: { enabled: boolean };
	hideShorts: {
		channel: { enabled: boolean };
		home: { enabled: boolean };
		search: { enabled: boolean };
		sidebar: { enabled: boolean };
		subscriptions: { enabled: boolean };
		videos: { enabled: boolean };
	};
	hideSidebarRecommendedVideos: { enabled: boolean; expandPlayer: boolean };
	hideTranslateComment: { enabled: boolean };
	hideVideoDuration: { enabled: boolean };
	hideWatchedVideos: {
		enabled: boolean;
		excludeMusicVideos: boolean;
		minWatchedPercent: number;
		shownThreshold: number;
	};
	keepScrubPreviewsVisible: { enabled: boolean };
	keywordBlocklist: { enabled: boolean; keywords: string };
	language: AvailableLocales;
	loopButton: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
	};
	maximizePlayerButton: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
	};
	miniPlayer: {
		defaultPosition: MiniPlayerPosition;
		defaultSize: MiniPlayerSize;
		enabled: boolean;
	};
	miniPlayerButton: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
	};
	monoToStereoButton: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
		enableByDefault: boolean;
	};
	onScreenDisplay: {
		color: OnScreenDisplayColor;
		hideTime: number;
		opacity: number;
		padding: number;
		position: OnScreenDisplayPosition;
		type: OnScreenDisplayType;
	};
	openSettingsOnMajorOrMinorVersionChange: boolean;
	openTranscriptButton: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
	};
	openYouTubeSettingsOnHover: { enabled: boolean };
	pauseBackgroundPlayers: { enabled: boolean };
	pauseUntilClick: { enabled: boolean };
	playbackHoldSpeed: { enabled: boolean; holdSpeed: number };
	playbackSpeedBoostGesture: {
		enabled: boolean;
		speed: number;
	};
	playbackSpeedButtons: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
		resetButton: { enabled: boolean };
		speed: number;
	};
	playerQuality: {
		enabled: boolean;
		fallbackStrategy: PlayerQualityFallbackStrategy;
		fpsPreference: FpsPreference;
		preferPremium: boolean;
		quality: YoutubePlayerQualityLevel;
	};
	playerSpeed: {
		channelSpeeds: string;
		enabled: boolean;
		musicSpeed: number;
		shortsSpeed: number;
		speed: number;
	};
	playlistLength: {
		enabled: boolean;
		lengthGetMethod: PlaylistLengthGetMethod;
		watchTimeGetMethod: PlaylistWatchTimeGetMethod;
	};
	playlistManagementButtons: {
		removeAllButton: { enabled: boolean };
		removeButton: { enabled: boolean };
		resetButton: { enabled: boolean };
	};
	playlistReverseButton: { enabled: boolean };
	preferredAudioLanguage: { allowAutoDubbed: boolean; enabled: boolean; languages: string };
	remainingTime: { enabled: boolean };
	rememberVolume: { enabled: boolean };
	removeRedirect: { enabled: boolean };
	restoreFullscreenScrolling: { enabled: boolean };
	saveToWatchLaterButton: { enabled: boolean };
	screenshotButton: {
		button: {
			enabled: boolean;
			fullscreenPlacement: FullscreenPlacement;
			placement: ButtonPlacement;
		};
		dateFormat: ScreenshotDateFormat;
		filename: string;
		format: ScreenshotFormat;
		saveAs: ScreenshotType;
		saveDir: string;
		timestampFormat: ScreenshotTimestampFormat;
		timestampSeparator: ScreenshotTimestampSeparator;
	};
	scrollWheelSpeedButtonControl: { enabled: boolean; step: number };
	scrollWheelSpeedControl: {
		enabled: boolean;
		holdModifierKey: boolean;
		modifierKey: ModifierKey;
		steps: number;
	};
	scrollWheelVolumeControl: {
		enabled: boolean;
		holdModifierKey: boolean;
		holdRightClick: boolean;
		modifierKey: ModifierKey;
		steps: number;
	};
	seekbarHeight: { enabled: boolean; height: number; hideThumb: boolean };
	shareShortener: { enabled: boolean };
	sharpCorners: { enabled: boolean };
	shortsAutoScroll: { enabled: boolean };
	showControlsWhileScrubbing: { enabled: boolean };
	showExactUploadDate: { enabled: boolean };
	showFullChapterTitleOnHover: { enabled: boolean };
	skipContinueWatching: { enabled: boolean };
	stableVolume: { enabled: boolean; mode: StableVolumeMode };
	stopShortsAtEnd: { enabled: boolean };
	timestampPeek: { enabled: boolean };
	videoHistory: { enabled: boolean; resumeType: VideoHistoryResumeType };
	videosPerRow: { enabled: boolean; videosPerRow: number };
	volumeBoost: {
		amount: number;
		button: { fullscreenPlacement: FullscreenPlacement; placement: ButtonPlacement };
		enabled: boolean;
		mode: VolumeBoostMode;
	};
};
export type configurationId = Path<configuration>;
export type configurationKeys = keyof configuration;
