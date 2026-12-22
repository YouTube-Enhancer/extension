import { describe, expect, test } from "vitest";

import { normalizePreference, serializeDrcPreference } from "./index";

describe("normalizePreference", () => {
	test("reads the player's numeric answers as 0 and 1", () => {
		expect(normalizePreference(0)).toBe(0);
		expect(normalizePreference(1)).toBe(1);
	});

	test("coerces the string and boolean forms the player can answer with", () => {
		expect(normalizePreference("0")).toBe(0);
		expect(normalizePreference("1")).toBe(1);
		expect(normalizePreference(false)).toBe(0);
		expect(normalizePreference(true)).toBe(1);
	});

	test("answers null for anything that is not a stored preference", () => {
		expect(normalizePreference(null)).toBeNull();
		expect(normalizePreference(undefined)).toBeNull();
		expect(normalizePreference(2)).toBeNull();
		expect(normalizePreference("yes")).toBeNull();
		expect(normalizePreference({})).toBeNull();
	});
});

describe("serializeDrcPreference", () => {
	test("nothing captured means no write at all", () => {
		expect(serializeDrcPreference(null)).toBeNull();
	});

	test("a captured value is the one the restore writes back", () => {
		expect(JSON.parse(serializeDrcPreference(0) ?? "null")).toEqual({ data: "0" });
		expect(JSON.parse(serializeDrcPreference(1) ?? "null")).toEqual({ data: "1" });
	});

	test("matches the gear-menu's yt-player-drc-pref entry shape exactly", () => {
		expect(serializeDrcPreference(0)).toBe('{"data":"0"}');
		expect(serializeDrcPreference(1)).toBe('{"data":"1"}');
	});
});
