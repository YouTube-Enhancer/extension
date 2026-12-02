import { describe, expect, test } from "vitest";

import { getVideoIdFromHref } from "@/src/utils/url";

describe("getVideoIdFromHref", () => {
	test("reads the v param from a path with a query", () => {
		expect(getVideoIdFromHref("/watch?v=abc123&t=1")).toBe("abc123");
	});

	test("reads the v param from an absolute URL", () => {
		expect(getVideoIdFromHref("https://www.youtube.com/watch?v=abc")).toBe("abc");
	});

	test("returns null when the query carries no v", () => {
		expect(getVideoIdFromHref("/watch?list=PLx")).toBeNull();
	});

	test("returns null for a missing, empty or malformed href", () => {
		expect(getVideoIdFromHref(null)).toBeNull();
		expect(getVideoIdFromHref("")).toBeNull();
		expect(getVideoIdFromHref("garbage")).toBeNull();
		expect(getVideoIdFromHref("https://")).toBeNull();
	});
});
