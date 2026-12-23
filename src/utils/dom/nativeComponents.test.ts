import { describe, expect, test } from "vitest";

import { classifyLockupHref } from "./nativeComponents";

// A fixed origin keeps the classification pure; the DOM fallback passes location.origin.
const ORIGIN = "https://www.youtube.com";

describe("classifyLockupHref", () => {
	test("a plain watch link is a video", () => {
		expect(classifyLockupHref("/watch?v=abc", ORIGIN)).toBe("video");
	});

	test("a playlist-resident watch link stays a video (the list param does not flip it)", () => {
		expect(classifyLockupHref("/watch?v=abc&list=PL1", ORIGIN)).toBe("video");
	});

	test("a playlist link is a playlist", () => {
		expect(classifyLockupHref("/playlist?list=PL1", ORIGIN)).toBe("playlist");
	});

	test("a watch link with no v param is inconclusive", () => {
		expect(classifyLockupHref("/watch", ORIGIN)).toBeNull();
	});

	test("an unparseable href is inconclusive instead of throwing", () => {
		// The guard exists so one malformed page-supplied href cannot abort the caller's whole
		// loop. ':not a url' is not a guard case: the URL parser resolves it to the path
		// '/:not%20a%20url', so the thrower here is a genuinely malformed absolute URL.
		expect(classifyLockupHref("http://[", ORIGIN)).toBeNull();
	});

	test("a shorts link classifies as playlist", () => {
		// SUSPECT: a shorts link is a video, but the classifier keys on /watch, so it lands on
		// "playlist" - a conclusive non-video that the consumer permanently skips, and shorts
		// rows therefore never get the Watch Later button. Pinned as today's behavior; if shorts
		// rows should get buttons, teach the classifier a shorts rule here.
		expect(classifyLockupHref("/shorts/abc", ORIGIN)).toBe("playlist");
	});
});
