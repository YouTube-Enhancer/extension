import { describe, expect, it } from "vitest";

import { convertShortsUrl } from "./utils";

describe("convertShortsUrl", () => {
	it("converts a plain Shorts URL", () => {
		expect(convertShortsUrl(new URL("https://www.youtube.com/shorts/Ay8lynMZ4mE"))).toBe(
			"/watch?v=Ay8lynMZ4mE"
		);
	});

	it("preserves t, list, and hash while dropping feature and any existing v", () => {
		const url = new URL(
			"https://www.youtube.com/shorts/Ay8lynMZ4mE?t=42&feature=share&list=WL&v=stale#frag"
		);
		expect(convertShortsUrl(url)).toBe("/watch?v=Ay8lynMZ4mE&t=42&list=WL#frag");
	});

	it("returns null for the Shorts root and for non-Shorts paths", () => {
		expect(convertShortsUrl(new URL("https://www.youtube.com/shorts/"))).toBeNull();
		expect(convertShortsUrl(new URL("https://www.youtube.com/watch?v=Ay8lynMZ4mE"))).toBeNull();
		expect(convertShortsUrl(new URL("https://www.youtube.com/"))).toBeNull();
	});
});
