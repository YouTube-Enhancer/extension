import type { configuration } from "@/src/types";

import { deepMerge } from "@/src/utils/config/utils";

/**
 * The "Comfy defaults" preset (#512): a curated bundle of sensible defaults
 * applied over the user's current settings from the options page.
 *
 * This is a settings action, not a registry feature and not a change to any
 * feature's metadata defaults: it only writes these values into storage, and
 * each one stays reversible by toggling the feature off afterwards. Nothing
 * beyond this list is enabled.
 *
 * Button features carry their switch at `<feature>.button.enabled`, so the
 * preset writes that path (and leaves sibling button settings, such as the
 * playback-speed step, untouched at their current values).
 */
export const comfyPreset = {
	automaticTheaterMode: { enabled: true },
	disableVideoPreviews: { enabled: true },
	hideEndScreenCards: { enabled: true },
	hidePlayButtonTooltip: { enabled: true },
	hideScrollBar: { enabled: true },
	pauseBackgroundPlayers: { enabled: true },
	playbackSpeedButtons: { button: { enabled: true, placement: "below_player" } },
	rememberVolume: { enabled: true },
	restoreFullscreenScrolling: { enabled: true },
	screenshotButton: { button: { enabled: true, placement: "below_player" } },
	skipContinueWatching: { enabled: true },
	videoHistory: { enabled: true, resumeType: "automatic" }
} as const;

/**
 * Deep-merges the preset over `current`, preserving every setting the preset
 * does not mention (including sibling fields inside a touched feature).
 * Pure: `current` is not mutated.
 */
export function applyComfyPreset(current: configuration): configuration {
	return deepMerge(current, comfyPreset) as configuration;
}
