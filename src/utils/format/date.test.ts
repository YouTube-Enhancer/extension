import { afterEach, describe, expect, test, vi } from "vitest";

import { formatDateForFileName } from "@/src/utils/format/date";

/** The formatter reads `navigator.language`; pin the locale so the output is deterministic. */
const stubLocale = (language?: string): void => {
	vi.stubGlobal("navigator", { language });
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("formatDateForFileName", () => {
	test("formats a fixed local date with filename-safe separators", () => {
		stubLocale("en-GB");
		// Local-time constructor: the formatter reads local components, so the expectation
		// holds in every timezone (no UTC string is baked in here).
		expect(formatDateForFileName(new Date(2024, 0, 5, 9, 7, 5))).toBe("05-01-2024_09-07-05");
	});

	test("formats a date on the far side of a year boundary", () => {
		stubLocale("en-GB");
		expect(formatDateForFileName(new Date(2023, 11, 31, 23, 59, 59))).toBe("31-12-2023_23-59-59");
	});

	test("falls back to en-GB when the browser exposes no language", () => {
		stubLocale(undefined);
		expect(formatDateForFileName(new Date(2024, 0, 5, 9, 7, 5))).toBe("05-01-2024_09-07-05");
	});
});
