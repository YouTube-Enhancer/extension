import { describe, expect, test } from "vitest";

import type { configuration } from "@/src/types";

import { getDefaultConfiguration } from "@/src/utils/config/defaults";
import {
	isLegacyConfiguration,
	migrateConfiguration,
	parseStoredValue
} from "@/src/utils/config/utils";

import legacySettings from "../../../tests/test-settings-legacy.json";

const hideShortsSections = [
	"channel",
	"home",
	"search",
	"sidebar",
	"subscriptions",
	"videos"
] as const;

/** The pre-registry fixture read back through `getStoredSettings`' coercion step. */
const coercedLegacySettings = (): Record<string, unknown> =>
	Object.fromEntries(
		Object.entries(legacySettings).map(
			([key, value]) => [key, parseStoredValue(value as string)] as const
		)
	);

/**
 * Full expected output of migrating `tests/test-settings-legacy.json`, so every key of the user's
 * configuration is pinned — not just the ones a partial matcher happens to see.
 */
const expectedLegacyOutput = (): configuration => {
	// Typed as `configuration`: the core slices of getDefaultConfiguration() spread from an
	// `as const` object, so their properties arrive readonly and are not assignable in place.
	const expected: configuration = structuredClone(getDefaultConfiguration());

	// enable_* flags routed through the per-key map.
	expected.forwardRewindButtons.button.enabled = true;
	expected.loopButton.button.enabled = true;
	expected.loopButton.button.placement = "player_controls_right";
	expected.playlistManagementButtons.removeAllButton.enabled = true;
	expected.playlistManagementButtons.removeButton.enabled = true;
	expected.playlistManagementButtons.resetButton.enabled = false;
	expected.screenshotButton.button.enabled = true;
	expected.screenshotButton.button.placement = "below_player";
	expected.scrollWheelVolumeControl.enabled = true;
	expected.scrollWheelVolumeControl.holdModifierKey = true;
	expected.scrollWheelVolumeControl.holdRightClick = false;
	expected.volumeBoost.enabled = true;

	// snake_case value keys routed through the switch.
	expected.customCSS.code = "body { --yte-legacy: 1; }";
	expected.deepDarkCSS.colors = {
		colorShadow: "#111111",
		dimmerText: "#222222",
		hoverBackground: "#333333",
		mainBackground: "#444444",
		mainColor: "#555555",
		mainText: "#666666",
		secondBackground: "#777777"
	};
	expected.deepDarkCSS.preset = "Dracula";
	expected.featureMenu.openType = "hover";
	expected.forwardRewindButtons.time = 15;
	expected.globalVolume.volume = 50;
	expected.miniPlayer.defaultPosition = "top_left";
	expected.miniPlayer.defaultSize = "320x180";
	expected.onScreenDisplay.color = "red";
	expected.onScreenDisplay.hideTime = 1500;
	expected.onScreenDisplay.opacity = 80;
	expected.onScreenDisplay.padding = 10;
	expected.onScreenDisplay.position = "top_left";
	expected.onScreenDisplay.type = "line";
	expected.playerQuality.fallbackStrategy = "higher";
	expected.playerQuality.quality = "hd720";
	expected.playerSpeed.speed = 2;
	expected.playlistLength.lengthGetMethod = "html";
	expected.playlistLength.watchTimeGetMethod = "duration";
	expected.screenshotButton.format = "jpeg";
	expected.screenshotButton.saveAs = "both";
	expected.scrollWheelSpeedControl.modifierKey = "shiftKey";
	expected.scrollWheelSpeedControl.steps = 0.5;
	expected.scrollWheelVolumeControl.modifierKey = "altKey";
	expected.scrollWheelVolumeControl.steps = 10;
	expected.videoHistory.resumeType = "automatic";
	// Raw fixture value is the string `"3"` (JSON-encoded quotes); Number() of it is NaN.
	expected.volumeBoost.amount = Number('"3"');
	expected.volumeBoost.mode = "per_video";
	return expected;
};

describe("isLegacyConfiguration", () => {
	test("recognizes the repo's legacy fixture", () => {
		expect(isLegacyConfiguration(legacySettings)).toBe(true);
	});

	test.each([
		"osd_display_color",
		"player_speed",
		"volume_boost_amount",
		"speed_adjustment_steps",
		"volume_adjustment_steps"
	])("recognizes a config carrying only the %s key", (key) => {
		expect(isLegacyConfiguration({ [key]: "1" })).toBe(true);
	});

	test("does not flag a current-shaped configuration", () => {
		expect(isLegacyConfiguration(getDefaultConfiguration())).toBe(false);
	});

	test("does not flag an object with only unknown legacy-looking keys", () => {
		expect(isLegacyConfiguration({ youtube_data_api_v3_key: "legacy-api-key" })).toBe(false);
	});

	test.each([
		[null, false],
		[undefined, false],
		["enable_hide_shorts", false],
		[42, false]
	])("returns %s for a non-object input", (input, expected) => {
		expect(isLegacyConfiguration(input)).toBe(expected);
	});
});

describe("migrateConfiguration", () => {
	test("migrates the raw legacy fixture to the full current shape", () => {
		const rawStorage: Record<string, unknown> = {};
		const result = migrateConfiguration(legacySettings, getDefaultConfiguration(), rawStorage);

		expect(result).toEqual(expectedLegacyOutput());
		// Keys with no migration target are dropped rather than carried into the new config.
		expect(result).not.toHaveProperty("legacy_list_value");
		expect(result).not.toHaveProperty("youtube_data_api_v3_key");
		expect(result).not.toHaveProperty("enable_hide_shorts");
		// The fixture stores the remembered volumes as strings, so the number-only guard falls
		// back to the default 25 instead of the stored 11 / 22.
		expect(rawStorage).toEqual({
			"state:rememberVolume": { shortsPageVolume: 25, watchPageVolume: 25 }
		});
	});

	test("migrates the fixture after getStoredSettings' parseStoredValue pass", () => {
		const rawStorage: Record<string, unknown> = {};
		const result = migrateConfiguration(
			coercedLegacySettings(),
			getDefaultConfiguration(),
			rawStorage
		);

		const expected = expectedLegacyOutput();
		// The production read path turns `"true"` into a boolean before migration reaches it…
		for (const section of hideShortsSections) expected.hideShorts[section].enabled = true;
		// …turns `"3"` into the number 3…
		expected.volumeBoost.amount = 3;
		expect(result).toEqual(expected);
		// …and turns the remembered-volume strings into numbers, so 11 / 22 survive.
		expect(rawStorage).toEqual({
			"state:rememberVolume": { shortsPageVolume: 11, watchPageVolume: 22 }
		});
	});

	test("returns a current configuration unchanged", () => {
		const current = structuredClone(getDefaultConfiguration());
		expect(migrateConfiguration(current, getDefaultConfiguration())).toEqual(
			getDefaultConfiguration()
		);
	});

	test("drops keys it does not know instead of copying them into the result", () => {
		const result = migrateConfiguration(
			{ anotherUnknown: "x", totallyUnknown: { enabled: true } },
			getDefaultConfiguration()
		);
		expect(result).not.toHaveProperty("totallyUnknown");
		expect(result).not.toHaveProperty("anotherUnknown");
		expect(result).toEqual(getDefaultConfiguration());
	});

	test("applies a boolean enable_* flag to a feature whose config holds a button", () => {
		const result = migrateConfiguration(
			{ enable_copy_timestamp_url_button: true },
			getDefaultConfiguration()
		);
		expect(result.copyTimestampUrlButton.button.enabled).toBe(true);
		// No button_placements map → the default placement is left alone.
		expect(result.copyTimestampUrlButton.button.placement).toBe("player_controls_right");
	});

	test("prefers the remove-all flag over the remove flag for one key", () => {
		const result = migrateConfiguration(
			{ enable_remove_all_watched_button: true },
			getDefaultConfiguration()
		);
		expect(result.playlistManagementButtons.removeAllButton.enabled).toBe(true);
		expect(result.playlistManagementButtons.removeButton.enabled).toBe(false);
	});
});

describe("parseStoredValue", () => {
	test.each<[unknown, unknown]>([
		["42", 42],
		["-5", -5],
		["25.5", 25.5],
		// Leading zeros: JSON.parse rejects "007", so the numeric-string fallback coerces it to 7.
		["007", 7],
		["true", true],
		["false", false],
		// JSON null is neither boolean/number nor a non-null object → the raw string comes back.
		["null", "null"],
		// Empty string: JSON.parse throws and the trim() guard blocks Number("") → "".
		["", ""],
		["junk", "junk"],
		["1:2", "1:2"],
		// A JSON-encoded string that reads as a number is coerced.
		['"3"', 3]
	])("parses %j as %j", (input, expected) => {
		expect(parseStoredValue(input as string)).toEqual(expected);
	});

	test("coerces numeric strings inside a stored object, recursively", () => {
		expect(parseStoredValue('{"a":"1","nested":{"b":"2"}}')).toEqual({
			a: 1,
			nested: { b: 2 }
		});
	});

	test("leaves non-numeric strings inside an object alone", () => {
		expect(parseStoredValue('{"quality":"hd720"}')).toEqual({ quality: "hd720" });
	});

	test("keeps arrays inside an object as-is", () => {
		expect(parseStoredValue('{"list":["1","2"]}')).toEqual({ list: ["1", "2"] });
	});

	// SUSPECT: an array-typed value loses its array shape — convertNumericStrings starts from a
	// plain `{}`, so the indices become object keys. No configuration key is an array today, but
	// any future list-valued setting stored as JSON would silently come back as an object.
	test("returns an array input as an object keyed by index", () => {
		const result = parseStoredValue('[1,"2"]');
		expect(result).toEqual({ 0: 1, 1: 2 });
		expect(Array.isArray(result)).toBe(false);
	});
});
