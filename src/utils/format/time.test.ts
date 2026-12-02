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
		// Colon-less numeric input parses as seconds; non-numeric stays 0 via the NaN guard.
		["45", 45],
		["", 0],
		// No colon → the same early return, so junk hits the NaN guard and stays 0.
		["junk", 0]
	])("parses %j as %d", (input, expected) => {
		expect(timeStringToSeconds(input)).toBe(expected);
	});

	test("returns NaN when a segment itself is unparseable", () => {
		expect(timeStringToSeconds(":")).toBeNaN();
		expect(timeStringToSeconds("1:")).toBeNaN();
	});
});
