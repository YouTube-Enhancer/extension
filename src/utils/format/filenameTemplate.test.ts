import { describe, expect, test } from "vitest";

import {
	extractInvalidPlaceholders,
	formatScreenshotTimestamp,
	resolveFilenameTemplate,
	sanitizeFilename,
	type ScreenshotFilenameContext,
	screenshotFilenamePlaceholders,
	screenshotVideoTitleMaxBytes
} from "@/src/utils/format/filenameTemplate";

const baseContext: ScreenshotFilenameContext = {
	channelId: "UC1234567890abcdefghijkl",
	channelName: "Example Channel",
	chapterName: "Intro",
	date: "2026-12-23",
	extension: "png",
	resolution: "1920x1080",
	videoId: "abcdefghijk",
	// A hyphen timestamp keeps the expectations platform-independent: a colon is only preserved
	// where the file system allows it.
	videoTimestamp: "01-01",
	videoTitle: "A plain title"
};

describe("formatScreenshotTimestamp", () => {
	test("keeps the existing formats byte-identical", () => {
		expect(formatScreenshotTimestamp(61, "auto", "colon")).toBe("01:01");
		expect(formatScreenshotTimestamp(3661, "hhmmss", "colon")).toBe("01:01:01");
		expect(formatScreenshotTimestamp(3661, "mmss", "colon")).toBe("01:01");
	});

	test("applies the separator only to the unit separators", () => {
		expect(formatScreenshotTimestamp(61, "hhmmss", "hyphen")).toBe("00-01-01");
		expect(formatScreenshotTimestamp(61, "mmss", "colon")).toBe("01:01");
	});

	test("milliseconds keeps the whole-second layout and appends the fraction", () => {
		expect(formatScreenshotTimestamp(61.5, "milliseconds", "colon")).toBe("01:01.500");
		expect(formatScreenshotTimestamp(3661.25, "milliseconds", "colon")).toBe("01:01:01.250");
		expect(formatScreenshotTimestamp(61.5, "milliseconds", "hyphen")).toBe("01-01.500");
	});

	test("milliseconds differentiates frames inside one second", () => {
		expect(formatScreenshotTimestamp(5, "milliseconds", "hyphen")).toBe("00-05.000");
		expect(formatScreenshotTimestamp(5.999, "milliseconds", "hyphen")).toBe("00-05.999");
	});
});

describe("extractInvalidPlaceholders", () => {
	test("accepts the video title placeholder", () => {
		expect(screenshotFilenamePlaceholders).toContain("{video title}");
		expect(extractInvalidPlaceholders("clip-{video title}")).toEqual([]);
	});

	test("flags tokens that are not placeholders", () => {
		expect(extractInvalidPlaceholders("{video title}-{bogus}")).toEqual(["{bogus}"]);
	});

	test("flags a stray opening brace", () => {
		expect(extractInvalidPlaceholders("clip-{video title")).toEqual(["{"]);
	});
});

describe("resolveFilenameTemplate", () => {
	test("resolves the video timestamp placeholder including its decimal point", () => {
		const context = { ...baseContext, videoTimestamp: "01-01.500" };
		expect(resolveFilenameTemplate("clip-{video timestamp}", context)).toBe("clip-01-01.500");
	});

	test("resolves every placeholder and leaves unknown tokens empty", () => {
		// A hyphen timestamp keeps the expectation platform-independent: a colon is only preserved
		// where the file system allows it.
		const name = resolveFilenameTemplate(
			"{channel id}_{channel name}_{chapter name}_{date}_{extension}_{resolution}_{video id}_{video timestamp}",
			{ ...baseContext, videoTimestamp: "01-01.500" }
		);
		expect(name).toBe(
			"UC1234567890abcdefghijkl_Example Channel_Intro_2026-12-23_png_1920x1080_abcdefghijk_01-01.500"
		);
	});

	test("resolves the video title placeholder", () => {
		expect(
			resolveFilenameTemplate("{video title}", { ...baseContext, videoTitle: "My Video" })
		).toBe("My Video");
	});

	test("resolves every placeholder including the video title", () => {
		const name = resolveFilenameTemplate(
			"{channel id}_{channel name}_{chapter name}_{date}_{extension}_{resolution}_{video id}_{video timestamp}_{video title}",
			{ ...baseContext, videoTitle: "My Video" }
		);
		expect(name).toBe(
			"UC1234567890abcdefghijkl_Example Channel_Intro_2026-12-23_png_1920x1080_abcdefghijk_01-01_My Video"
		);
	});

	test("replaces characters a file name cannot hold in the title", () => {
		// Only characters every supported platform rejects, so the expectation holds on Windows too
		// (a colon is only replaced there, which is why the sample leaves it out).
		const title = 'What is "this" / that?* <here> | pipe';
		expect(resolveFilenameTemplate("{video title}", { ...baseContext, videoTitle: title })).toBe(
			"What is _this_ _ that__ _here_ _ pipe"
		);
	});

	test("caps an over-long title at the byte budget", () => {
		const title = "a".repeat(300);
		expect(resolveFilenameTemplate("{video title}", { ...baseContext, videoTitle: title })).toBe(
			"a".repeat(screenshotVideoTitleMaxBytes)
		);
		expect(
			resolveFilenameTemplate("clip-{video title}", { ...baseContext, videoTitle: title })
		).toBe(`clip-${"a".repeat(screenshotVideoTitleMaxBytes)}`);
	});

	test("never cuts a multi-byte title in half", () => {
		// 100 CJK characters are 300 UTF-8 bytes, so only 50 of them fit the budget
		const title = "口".repeat(100);
		expect(resolveFilenameTemplate("{video title}", { ...baseContext, videoTitle: title })).toBe(
			"口".repeat(50)
		);
	});

	test("resolves an unavailable title to an empty string", () => {
		expect(resolveFilenameTemplate("{video title}", { ...baseContext, videoTitle: "" })).toBeNull();
		expect(resolveFilenameTemplate("shot-{video title}", { ...baseContext, videoTitle: "" })).toBe(
			"shot-"
		);
	});

	test("returns null when only unknown placeholders remain", () => {
		expect(resolveFilenameTemplate("{unknown}", baseContext)).toBeNull();
	});
});

describe("sanitizeFilename", () => {
	test("keeps the millisecond decimal point", () => {
		// "." is legal in file names on every supported platform, so only the forbidden characters change.
		expect(sanitizeFilename("clip_01-01.500.png")).toBe("clip_01-01.500.png");
	});

	test("replaces forbidden characters without a budget", () => {
		expect(sanitizeFilename('a/b*c?d"e<f>g|h')).toBe("a_b_c_d_e_f_g_h");
	});

	test("keeps the result untouched when it fits the budget", () => {
		expect(sanitizeFilename("clip_01-01.png", screenshotVideoTitleMaxBytes)).toBe("clip_01-01.png");
	});

	test("caps to the budget on a code-point boundary", () => {
		expect(sanitizeFilename("a".repeat(200), screenshotVideoTitleMaxBytes)).toBe(
			"a".repeat(screenshotVideoTitleMaxBytes)
		);
		// A budget that lands inside a three-byte character walks back to the last whole one
		expect(sanitizeFilename("口".repeat(100), screenshotVideoTitleMaxBytes + 1)).toBe(
			"口".repeat(50)
		);
	});
});
