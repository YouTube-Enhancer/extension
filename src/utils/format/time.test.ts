import { describe, expect, test } from "vitest";

import { timeStringToSeconds } from "@/src/utils/format/time";

describe("timeStringToSeconds", () => {
	test.each<[string, number]>([
		["1:02:03", 3723],
		["02:03", 123],
		// Permissive: segments need no zero-padding ("1:2" is 60 + 2, not a parse failure).
		["1:2", 62],
		// Hours are not capped at 24.
		["100:00:00", 360000],
		// Minutes are not normalised either: 60 + 1 × 60.
		["1:60", 120],
		// A negative segment propagates straight into the total.
		["-1:30", -30],
		// SUSPECT: a colon-less value returns 0 instead of its seconds value — the early
		// `parts.length === 1` branch never reaches parseInt, so "45" is read as zero seconds
		// rather than 45 (the plan's documented expectation for this edge).
		["45", 0],
		["", 0],
		// No colon → the same early return, so junk never reaches parseInt either.
		["junk", 0]
	])("parses %j as %d", (input, expected) => {
		expect(timeStringToSeconds(input)).toBe(expected);
	});

	test("returns NaN when a segment itself is unparseable", () => {
		expect(timeStringToSeconds(":")).toBeNaN();
		expect(timeStringToSeconds("1:")).toBeNaN();
	});
});
