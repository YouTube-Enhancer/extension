import { describe, expect, test } from "vitest";

import { isStreamEndCrossing } from "./utils";

describe("isStreamEndCrossing", () => {
	test("fires at the earlier of the last 0.25s and 99% once the stream is no longer live", () => {
		expect(isStreamEndCrossing(99.5, 100, false)).toBe(true);
		expect(isStreamEndCrossing(99, 100, false)).toBe(true);
		expect(isStreamEndCrossing(1.9, 2, false)).toBe(true);
	});

	test("does not fire before the crossing", () => {
		expect(isStreamEndCrossing(50, 100, false)).toBe(false);
		expect(isStreamEndCrossing(1, 2, false)).toBe(false);
	});

	test("never fires while the player still reports the video as live", () => {
		expect(isStreamEndCrossing(99.9, 100, true)).toBe(false);
	});

	test("never fires for a live window (infinite or non-positive duration)", () => {
		expect(isStreamEndCrossing(10_000, Number.POSITIVE_INFINITY, false)).toBe(false);
		expect(isStreamEndCrossing(0, 0, false)).toBe(false);
		expect(isStreamEndCrossing(5, -1, false)).toBe(false);
	});

	test("never fires for an unreadable position", () => {
		expect(isStreamEndCrossing(Number.NaN, 100, false)).toBe(false);
		expect(isStreamEndCrossing(-1, 100, false)).toBe(false);
	});
});
