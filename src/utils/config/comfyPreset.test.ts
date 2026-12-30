import { describe, expect, test } from "vitest";

import type { configuration } from "@/src/types";

import { applyComfyPreset, comfyPreset } from "@/src/utils/config/comfyPreset";

function currentSettings(): configuration {
	return {
		automaticTheaterMode: { enabled: false },
		disableVideoPreviews: { enabled: false },
		hideEndScreenCards: { enabled: false },
		hidePlayButtonTooltip: { enabled: false },
		hideScrollBar: { enabled: false },
		language: "de-DE",
		pauseBackgroundPlayers: { enabled: false },
		playbackSpeedButtons: {
			button: { enabled: false, placement: "player_controls_right" },
			resetButton: { enabled: false },
			speed: 0.5
		},
		rememberVolume: { enabled: false },
		restoreFullscreenScrolling: { enabled: false },
		screenshotButton: {
			button: { enabled: false, placement: "player_controls_right" },
			dateFormat: "iso",
			filename: "keep-me",
			format: "jpeg",
			saveAs: "both",
			timestampFormat: "auto",
			timestampSeparator: "auto"
		},
		skipContinueWatching: { enabled: false },
		videoHistory: { enabled: false, resumeType: "prompt" }
	} as unknown as configuration;
}

describe("applyComfyPreset", () => {
	test("enables exactly the preset features with the preset values", () => {
		const result = applyComfyPreset(currentSettings());

		expect(result.screenshotButton.button).toMatchObject({
			enabled: true,
			placement: "below_player"
		});
		expect(result.playbackSpeedButtons.button).toMatchObject({
			enabled: true,
			placement: "below_player"
		});
		expect(result.pauseBackgroundPlayers.enabled).toBe(true);
		expect(result.automaticTheaterMode.enabled).toBe(true);
		expect(result.videoHistory).toMatchObject({ enabled: true, resumeType: "automatic" });
		expect(result.rememberVolume.enabled).toBe(true);
		expect(result.skipContinueWatching.enabled).toBe(true);
		expect(result.disableVideoPreviews.enabled).toBe(true);
		expect(result.hideEndScreenCards.enabled).toBe(true);
		expect(result.hidePlayButtonTooltip.enabled).toBe(true);
		expect(result.restoreFullscreenScrolling.enabled).toBe(true);
		expect(result.hideScrollBar.enabled).toBe(true);
	});

	test("preserves settings the preset does not mention, including siblings of touched fields", () => {
		const result = applyComfyPreset(currentSettings());

		expect(result.language).toBe("de-DE");
		// The preset must not change the speed step (it already defaults to 0.25).
		expect(result.playbackSpeedButtons.speed).toBe(0.5);
		expect(result.playbackSpeedButtons.resetButton.enabled).toBe(false);
		expect(result.screenshotButton.format).toBe("jpeg");
		expect(result.screenshotButton.filename).toBe("keep-me");
		expect(result.screenshotButton.saveAs).toBe("both");
	});

	test("does not mutate the input and is idempotent", () => {
		const current = currentSettings();
		const result = applyComfyPreset(current);

		expect(current.screenshotButton.button.enabled).toBe(false);
		expect(current.videoHistory.resumeType).toBe("prompt");
		expect(applyComfyPreset(result)).toEqual(result);
	});

	test("the preset touches no top-level key beyond the curated list", () => {
		expect(Object.keys(comfyPreset).sort()).toEqual(
			[
				"automaticTheaterMode",
				"disableVideoPreviews",
				"hideEndScreenCards",
				"hidePlayButtonTooltip",
				"hideScrollBar",
				"pauseBackgroundPlayers",
				"playbackSpeedButtons",
				"rememberVolume",
				"restoreFullscreenScrolling",
				"screenshotButton",
				"skipContinueWatching",
				"videoHistory"
			].sort()
		);
	});
});
