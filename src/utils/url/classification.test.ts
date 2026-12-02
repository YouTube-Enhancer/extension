import { afterEach, describe, expect, test, vi } from "vitest";

import type { PageType } from "@/src/features/_registry/types";

import {
	getCurrentPageType,
	invalidatePageTypeCache,
	isLivePage,
	refinePageTypeFromPlayer
} from "@/src/utils/url";

const mocks = vi.hoisted(() => ({
	refineLiveFlagFromPlayer: vi.fn<() => Promise<boolean>>()
}));

// The module under test imports only this seam from readiness; the factory mock keeps the
// runner in the plain-node environment (no DOM) the way featurePlayerManager.test.ts does.
vi.mock("@/src/utils/dom/readiness", () => ({
	refineLiveFlagFromPlayer: mocks.refineLiveFlagFromPlayer
}));

/** Swap `window.location` only — leaves any cached page type in place. */
const setLocation = (href: string): void => {
	const url = new URL(href);
	vi.stubGlobal("document", {});
	vi.stubGlobal("window", {
		location: {
			hostname: url.hostname,
			href: url.href,
			pathname: url.pathname,
			search: url.search
		}
	});
};

/** Fresh page: swap the location AND drop the module-level cache between cases. */
const withLocation = (href: string): void => {
	setLocation(href);
	invalidatePageTypeCache();
};

/** Classify from scratch (cache invalidated) for one URL. */
const classify = (href: string): null | PageType => {
	withLocation(href);
	return getCurrentPageType();
};

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
	invalidatePageTypeCache();
});

describe("classifyPageTypeFromUrl (via getCurrentPageType)", () => {
	test.each<[string, null | PageType]>([
		["https://www.youtube.com/", "home"],
		["https://www.youtube.com/feed/subscriptions", "subscriptions"],
		["https://www.youtube.com/results?search_query=x", "search"],
		["https://www.youtube.com/playlist?list=PL123", "playlist"],
		["https://www.youtube.com/shorts/abc", "shorts"],
		["https://www.youtube.com/live/abc", "live"],
		["https://www.youtube.com/watch?v=abc123", "watch"],
		["https://www.youtube.com/@channel", "channel_home"],
		["https://www.youtube.com/@channel/videos", "channel_videos"],
		["https://www.youtube.com/@channel/streams", "channel_streams"],
		// SUSPECT: the ladder only matches the posts tab at `@name/posts`, so
		// `@name/community` (the URL shape YouTube serves for a channel's Posts tab) falls
		// through every branch to null — posts-gated features never run on that URL.
		["https://www.youtube.com/@channel/community", null],
		["https://www.youtube.com/@channel/posts", "channel_posts"],
		["https://example.com/watch?v=abc123", null],
		["https://www.youtube.com/garbage/path", null]
	])("classifies %s as %s", (href, expected) => {
		expect(classify(href)).toBe(expected);
	});

	test("an unclassifiable URL is re-classified on every call (nulls are not cached)", () => {
		expect(classify("https://www.youtube.com/garbage/path")).toBeNull();
		setLocation("https://www.youtube.com/shorts/abc");
		// Nothing invalidated the cache, yet the null result did not stick.
		expect(getCurrentPageType()).toBe("shorts");
	});
});

describe("page-type cache", () => {
	test("classifies on the first call and does not re-classify afterwards", () => {
		withLocation("https://www.youtube.com/shorts/abc");
		expect(getCurrentPageType()).toBe("shorts");

		// Same cache slot, different URL: no invalidation means no re-classification.
		setLocation("https://www.youtube.com/watch?v=abc123");
		expect(getCurrentPageType()).toBe("shorts");
	});

	test("invalidatePageTypeCache() forces a fresh classification", () => {
		withLocation("https://www.youtube.com/shorts/abc");
		expect(getCurrentPageType()).toBe("shorts");

		setLocation("https://www.youtube.com/watch?v=abc123");
		invalidatePageTypeCache();
		expect(getCurrentPageType()).toBe("watch");
	});

	test("returns null with no window/document (bare node environment)", () => {
		vi.unstubAllGlobals();
		invalidatePageTypeCache();
		expect(getCurrentPageType()).toBeNull();
	});
});

describe("isLivePage", () => {
	test("cached 'live' wins even after the URL moves off /live", () => {
		withLocation("https://www.youtube.com/live/abc");
		expect(getCurrentPageType()).toBe("live");

		setLocation("https://www.youtube.com/watch?v=abc123");
		expect(isLivePage()).toBe(true);
	});

	// The cache short-circuits the path lookup, so a stale "watch" masks a live path.
	test("cached 'watch' returns false even on a /live path", () => {
		withLocation("https://www.youtube.com/watch?v=abc123");
		expect(getCurrentPageType()).toBe("watch");

		setLocation("https://www.youtube.com/live/abc");
		expect(isLivePage()).toBe(false);
	});

	test("no cache: /live path is live", () => {
		withLocation("https://www.youtube.com/live/abc");
		expect(isLivePage()).toBe(true);
	});

	test("no cache: /watch path is not live", () => {
		withLocation("https://www.youtube.com/watch?v=abc123");
		expect(isLivePage()).toBe(false);
	});
});

describe("refinePageTypeFromPlayer", () => {
	test("commits 'live' when the player confirms and the URL is unchanged", async () => {
		mocks.refineLiveFlagFromPlayer.mockResolvedValue(true);
		withLocation("https://www.youtube.com/watch?v=abc123");

		await expect(refinePageTypeFromPlayer()).resolves.toBe("live");
		expect(getCurrentPageType()).toBe("live");
		expect(mocks.refineLiveFlagFromPlayer).toHaveBeenCalledWith({ urlVideoId: "abc123" });
	});

	test("stays 'watch' when the player reports the stream is not live", async () => {
		mocks.refineLiveFlagFromPlayer.mockResolvedValue(false);
		withLocation("https://www.youtube.com/watch?v=abc123");

		await expect(refinePageTypeFromPlayer()).resolves.toBe("watch");
		expect(getCurrentPageType()).toBe("watch");
	});

	test("does not overwrite the cache when the URL changes mid-await", async () => {
		mocks.refineLiveFlagFromPlayer.mockImplementation(() => {
			// SPA navigation lands while the ~5 s player poll is in flight.
			setLocation("https://www.youtube.com/watch?v=other456");
			invalidatePageTypeCache();
			return Promise.resolve(true);
		});
		withLocation("https://www.youtube.com/watch?v=abc123");

		// `stillCurrent` is false (different video id), so the old video's live flag is dropped
		// and the result is the new URL's classification.
		await expect(refinePageTypeFromPlayer()).resolves.toBe("watch");
		expect(getCurrentPageType()).toBe("watch");
	});

	test("does not overwrite the cache when the URL leaves watch entirely mid-await", async () => {
		mocks.refineLiveFlagFromPlayer.mockImplementation(() => {
			setLocation("https://www.youtube.com/shorts/xyz");
			invalidatePageTypeCache();
			return Promise.resolve(true);
		});
		withLocation("https://www.youtube.com/watch?v=abc123");

		await expect(refinePageTypeFromPlayer()).resolves.toBe("shorts");
		expect(getCurrentPageType()).toBe("shorts");
	});

	test("leaves non-watch pages unchanged and never polls the player", async () => {
		withLocation("https://www.youtube.com/shorts/abc");

		await expect(refinePageTypeFromPlayer()).resolves.toBe("shorts");
		expect(mocks.refineLiveFlagFromPlayer).not.toHaveBeenCalled();
	});
});
