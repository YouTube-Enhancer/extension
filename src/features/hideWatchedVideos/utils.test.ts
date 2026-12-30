import { describe, expect, test } from "vitest";

import type { Nullable } from "@/src/types";

import {
	DEFAULT_MIN_WATCHED_PERCENT,
	getContainerVideoId,
	getContainerWatchedPercent,
	incrementShownCount,
	isMusicCategory,
	normalizeMinWatchedPercent,
	normalizeShownThreshold,
	parseProgressPercent,
	type ProgressBarElement,
	progressPercentFromBar,
	removeShownCount,
	SHOWN_COUNTS_CAP,
	type VideoLinkElement
} from "./utils";

/** A progress bar stand-in: only the members the percent read uses. */
function fakeBar(options: {
	inlineWidth?: string;
	parentWidth?: number;
	width?: number;
}): ProgressBarElement {
	return {
		getBoundingClientRect: () => ({ width: options.width ?? 0 }),
		parentElement: {
			getBoundingClientRect: () => ({ width: options.parentWidth ?? 0 })
		},
		style: { width: options.inlineWidth ?? "" }
	};
}

/** A container stand-in handing back exactly the given bars. */
function fakeContainer(bars: ProgressBarElement[]): ParentNode {
	return {
		querySelectorAll: () => bars
	} as unknown as ParentNode;
}

describe("parseProgressPercent", () => {
	test("reads a percent width", () => {
		expect(parseProgressPercent("42%")).toBe(42);
		expect(parseProgressPercent(" 99.5% ")).toBe(99.5);
		expect(parseProgressPercent("0%")).toBe(0);
	});

	test("clamps an out-of-range percent instead of trusting it", () => {
		expect(parseProgressPercent("120%")).toBe(100);
	});

	test("returns null for a width that is not a percent", () => {
		expect(parseProgressPercent("")).toBeNull();
		expect(parseProgressPercent("120px")).toBeNull();
		expect(parseProgressPercent("auto")).toBeNull();
	});
});

describe("normalizeMinWatchedPercent", () => {
	test("keeps an in-range threshold", () => {
		expect(normalizeMinWatchedPercent(1)).toBe(1);
		expect(normalizeMinWatchedPercent(95)).toBe(95);
	});

	test("clamps to 0-100", () => {
		expect(normalizeMinWatchedPercent(-5)).toBe(0);
		expect(normalizeMinWatchedPercent(150)).toBe(100);
	});

	test("falls back to the default for a non-finite value", () => {
		expect(normalizeMinWatchedPercent(Number.NaN)).toBe(DEFAULT_MIN_WATCHED_PERCENT);
	});
});

describe("progressPercentFromBar", () => {
	test("prefers the inline percent width over the rendered ratio", () => {
		expect(
			progressPercentFromBar(fakeBar({ inlineWidth: "80%", parentWidth: 100, width: 10 }))
		).toBe(80);
	});

	test("falls back to the rendered-width ratio", () => {
		expect(progressPercentFromBar(fakeBar({ parentWidth: 200, width: 50 }))).toBe(25);
	});

	test("returns null when neither width can be read", () => {
		expect(progressPercentFromBar(fakeBar({}))).toBeNull();
		expect(progressPercentFromBar(fakeBar({ parentWidth: 0, width: 50 }))).toBeNull();
	});
});

describe("getContainerWatchedPercent", () => {
	test("returns the highest percent among the container's bars", () => {
		const container = fakeContainer([
			fakeBar({ inlineWidth: "10%" }),
			fakeBar({ inlineWidth: "97%" })
		]);
		expect(getContainerWatchedPercent(container)).toBe(97);
	});

	test("returns null when the container carries no progress bar", () => {
		expect(getContainerWatchedPercent(fakeContainer([]))).toBeNull();
	});
});

/** A link stand-in handing back exactly the given href (or none). */
function fakeLink(href: Nullable<string>): VideoLinkElement {
	return { getAttribute: () => href };
}

describe("getContainerVideoId", () => {
	test("reads the id from the first watch link", () => {
		const container = {
			querySelectorAll: () => [fakeLink("/watch?v=abc123XYZ_0&t=9")]
		};
		expect(getContainerVideoId(container)).toBe("abc123XYZ_0");
	});

	test("skips links without a video id", () => {
		const container = {
			querySelectorAll: () => [fakeLink("/channel/UC1"), fakeLink(null), fakeLink("/watch?v=late")]
		};
		expect(getContainerVideoId(container)).toBe("late");
	});

	test("returns null when no link carries an id", () => {
		const container = { querySelectorAll: () => [fakeLink("/watch?list=PL1")] };
		expect(getContainerVideoId(container)).toBeNull();
	});
});

describe("normalizeShownThreshold", () => {
	test("keeps in-range values and truncates fractions", () => {
		expect(normalizeShownThreshold(3)).toBe(3);
		expect(normalizeShownThreshold(2.9)).toBe(2);
	});

	test("clamps negative and huge values", () => {
		expect(normalizeShownThreshold(-1)).toBe(0);
		expect(normalizeShownThreshold(10_000)).toBe(1000);
	});

	test("falls back to the default for a non-finite value", () => {
		expect(normalizeShownThreshold(Number.NaN)).toBe(0);
	});
});

describe("incrementShownCount", () => {
	test("counts a new video at 1 without mutating the input", () => {
		const counts = { a: 2 };
		expect(incrementShownCount(counts, "b")).toEqual({ a: 2, b: 1 });
		expect(counts).toEqual({ a: 2 });
	});

	test("increments an existing video and refreshes its recency", () => {
		const counts = { a: 1, b: 1 };
		const next = incrementShownCount(counts, "a");
		expect(next).toEqual({ a: 2, b: 1 });
		expect(Object.keys(next)).toEqual(["b", "a"]);
	});

	test("prunes the oldest entries past the cap", () => {
		const counts: Record<string, number> = {};
		for (let i = 0; i < SHOWN_COUNTS_CAP; i++) counts[`v${i}`] = 1;
		const next = incrementShownCount(counts, "fresh");
		expect(Object.keys(next)).toHaveLength(SHOWN_COUNTS_CAP);
		expect(next["v0"]).toBeUndefined();
		expect(next.fresh).toBe(1);
	});
});

describe("isMusicCategory", () => {
	test("matches only the Music category", () => {
		expect(isMusicCategory("Music")).toBe(true);
		expect(isMusicCategory(" Music ")).toBe(true);
		expect(isMusicCategory("Pets & Animals")).toBe(false);
		expect(isMusicCategory("music")).toBe(false);
		expect(isMusicCategory(null)).toBe(false);
	});
});

describe("removeShownCount", () => {
	test("drops the video's entry", () => {
		expect(removeShownCount({ a: 3, b: 1 }, "a")).toEqual({ b: 1 });
	});

	test("returns the same record when the video was never counted", () => {
		const counts = { b: 1 };
		expect(removeShownCount(counts, "a")).toBe(counts);
	});
});
