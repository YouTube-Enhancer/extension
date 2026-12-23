import { describe, expect, test } from "vitest";

import {
	formatScreenshotTimestamp,
	resolveFilenameTemplate,
	sanitizeFilename,
	type ScreenshotFilenameContext
} from "@/src/utils/format/filenameTemplate";

const baseContext: ScreenshotFilenameContext = {
	channelId: "UC1234567890abcdefghijkl",
	channelName: "Example Channel",
	chapterName: "Intro",
	date: "2026-12-23",
	extension: "png",
	resolution: "1920x1080",
	videoId: "abcdefghijk",
	videoTimestamp: "01:01"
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

	test("returns null when only unknown placeholders remain", () => {
		expect(resolveFilenameTemplate("{unknown}", baseContext)).toBeNull();
	});
});

describe("sanitizeFilename", () => {
	test("keeps the millisecond decimal point", () => {
		// "." is legal in file names on every supported platform, so only the forbidden characters change.
		expect(sanitizeFilename("clip_01-01.500.png")).toBe("clip_01-01.500.png");
	});
});
