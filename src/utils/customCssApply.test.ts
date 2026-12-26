import { describe, expect, test } from "vitest";

import {
	MAX_CUSTOM_CSS_APPLY_CODE_LENGTH,
	parseApplyCustomCssMessage,
	parsePendingCustomCssApply,
	PENDING_CUSTOM_CSS_MAX_AGE_MS
} from "@/src/utils/customCssApply";

const NOW = 1_700_000_000_000;

describe("parseApplyCustomCssMessage", () => {
	test("accepts a well-formed message", () => {
		expect(
			parseApplyCustomCssMessage({
				code: "body { color: red; }",
				type: "yt-enhancer:apply-custom-css",
				version: 1
			})
		).toBe("body { color: red; }");
	});

	test("accepts code at exactly the length cap", () => {
		const code = "a".repeat(MAX_CUSTOM_CSS_APPLY_CODE_LENGTH);
		expect(
			parseApplyCustomCssMessage({ code, type: "yt-enhancer:apply-custom-css", version: 1 })
		).toBe(code);
	});

	test.each([
		["a non-object message", "yt-enhancer:apply-custom-css"],
		["a null message", null],
		["a wrong type", { code: "body{}", type: "yt-enhancer:other", version: 1 }],
		["a wrong version", { code: "body{}", type: "yt-enhancer:apply-custom-css", version: 2 }],
		["a missing version", { code: "body{}", type: "yt-enhancer:apply-custom-css" }],
		["an empty code", { code: "", type: "yt-enhancer:apply-custom-css", version: 1 }],
		[
			"an oversize code",
			{
				code: "a".repeat(MAX_CUSTOM_CSS_APPLY_CODE_LENGTH + 1),
				type: "yt-enhancer:apply-custom-css",
				version: 1
			}
		],
		["a non-string code", { code: 42, type: "yt-enhancer:apply-custom-css", version: 1 }],
		["a missing code", { type: "yt-enhancer:apply-custom-css", version: 1 }]
	])("rejects %s", (_label, message) => {
		expect(parseApplyCustomCssMessage(message)).toBeNull();
	});
});

describe("parsePendingCustomCssApply", () => {
	test("accepts a fresh pending value", () => {
		expect(parsePendingCustomCssApply({ code: "body{}", ts: NOW - 1000 }, NOW)).toEqual({
			code: "body{}",
			ts: NOW - 1000
		});
	});

	test("accepts a pending value just inside the freshness window", () => {
		const ts = NOW - PENDING_CUSTOM_CSS_MAX_AGE_MS + 1;
		expect(parsePendingCustomCssApply({ code: "body{}", ts }, NOW)).toEqual({ code: "body{}", ts });
	});

	test.each([
		["a non-object value", "body{}"],
		["a null value", null],
		["a missing code", { ts: NOW }],
		["an empty code", { code: "", ts: NOW }],
		["an oversize code", { code: "a".repeat(MAX_CUSTOM_CSS_APPLY_CODE_LENGTH + 1), ts: NOW }],
		["a non-string code", { code: 42, ts: NOW }],
		["a missing timestamp", { code: "body{}" }],
		["a non-number timestamp", { code: "body{}", ts: "now" }],
		["a future timestamp", { code: "body{}", ts: NOW + 1000 }],
		["a stale timestamp", { code: "body{}", ts: NOW - PENDING_CUSTOM_CSS_MAX_AGE_MS }],
		["a very old timestamp", { code: "body{}", ts: NOW - PENDING_CUSTOM_CSS_MAX_AGE_MS - 1 }]
	])("rejects %s", (_label, value) => {
		expect(parsePendingCustomCssApply(value, NOW)).toBeNull();
	});
});
