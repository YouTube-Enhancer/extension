import { Buffer } from "node:buffer";
import { describe, expect, test } from "vitest";

import { buildCssShareUrl, canShareCustomCss, encodeCssForShare } from "./share";

const decodeShareFragment = (url: string): string =>
	Buffer.from(url.split("#css=")[1] ?? "", "base64url").toString("utf8");

describe("encodeCssForShare", () => {
	test("round-trips plain CSS", () => {
		const code = "body { color: red; }";
		expect(Buffer.from(encodeCssForShare(code), "base64url").toString("utf8")).toBe(code);
	});

	test("round-trips non-ASCII CSS", () => {
		const code = '.café::before { content: "✓"; }';
		expect(Buffer.from(encodeCssForShare(code), "base64url").toString("utf8")).toBe(code);
	});

	test("uses the base64url alphabet without padding", () => {
		expect(encodeCssForShare("body { color: red; }")).not.toMatch(/[+/=]/);
	});
});

describe("buildCssShareUrl", () => {
	test("puts the encoded CSS in the share page fragment", () => {
		const code = "body { --accent: #fff; }";
		const url = buildCssShareUrl(code);
		expect(url.startsWith("https://yt-enhancer.dev/css-snippets/share#css=")).toBe(true);
		expect(decodeShareFragment(url)).toBe(code);
	});
});

describe("canShareCustomCss", () => {
	test.each([
		["a non-empty value while enabled", "body{}", false, true],
		["a non-empty value while disabled", "body{}", true, false],
		["an empty value while enabled", "", false, false],
		["a whitespace-only value while enabled", "  \n\t ", false, false]
	])("returns %s: %s", (_label, value, disabled, expected) => {
		expect(canShareCustomCss(value, disabled)).toBe(expected);
	});
});
