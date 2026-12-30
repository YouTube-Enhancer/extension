import { describe, expect, test } from "vitest";

import { isValidScreenshotSaveDir, normalizeScreenshotSaveDir } from "./saveDir";

describe("normalizeScreenshotSaveDir", () => {
	test.each([
		["", ""],
		["   ", ""],
		["Screenshots", "Screenshots"],
		[" Pictures / Screenshots ", "Pictures/Screenshots"],
		["a/b/c", "a/b/c"]
	])("normalizes %j to %j", (input, expected) => {
		expect(normalizeScreenshotSaveDir(input)).toBe(expected);
		expect(isValidScreenshotSaveDir(input)).toBe(true);
	});

	test.each([
		[".."],
		["../evil"],
		["a/../b"],
		["."],
		["./shots"],
		["/absolute"],
		["a\\b"],
		["C:\\shots"],
		["a//b"],
		["a/"],
		["/"],
		["a/\u0007b"]
	])("rejects %j", (input) => {
		expect(normalizeScreenshotSaveDir(input)).toBeNull();
		expect(isValidScreenshotSaveDir(input)).toBe(false);
	});
});
