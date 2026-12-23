import { describe, expect, test } from "vitest";

import { formatVideoTimestamp, timeStringToSeconds } from "@/src/utils/format/time";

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

describe("formatVideoTimestamp", () => {
	test("keeps the existing formats byte-identical", () => {
		// "auto" drops the hour only below one hour; the others force or forbid it.
		expect(formatVideoTimestamp(61)).toBe("01:01");
		expect(formatVideoTimestamp(3661)).toBe("01:01:01");
		expect(formatVideoTimestamp(61, "hhmmss")).toBe("00:01:01");
		expect(formatVideoTimestamp(3661, "hhmmss")).toBe("01:01:01");
		expect(formatVideoTimestamp(3661, "mmss")).toBe("01:01");
	});

	test("floors to whole seconds and never goes negative", () => {
		expect(formatVideoTimestamp(59.999)).toBe("00:59");
		expect(formatVideoTimestamp(-5)).toBe("00:00");
	});

	test("milliseconds appends the three-digit fraction to the auto layout", () => {
		expect(formatVideoTimestamp(61.5, "milliseconds")).toBe("01:01.500");
		expect(formatVideoTimestamp(3661.25, "milliseconds")).toBe("01:01:01.250");
		expect(formatVideoTimestamp(0.001, "milliseconds")).toBe("00:00.001");
	});

	test("milliseconds separates the first and last frame of a second", () => {
		// The whole point of the format: 5.0 and 5.999 used to collapse to the same "00:05".
		expect(formatVideoTimestamp(5, "milliseconds")).toBe("00:05.000");
		expect(formatVideoTimestamp(5.999, "milliseconds")).toBe("00:05.999");
	});

	test("milliseconds never carries into the next second", () => {
		expect(formatVideoTimestamp(1.9996, "milliseconds")).toBe("00:01.999");
	});

	test("milliseconds clamps negative input to zero", () => {
		expect(formatVideoTimestamp(-1.5, "milliseconds")).toBe("00:00.000");
	});
});
