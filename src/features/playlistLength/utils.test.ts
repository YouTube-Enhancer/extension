import { afterEach, describe, expect, test, vi } from "vitest";

import { calculateWatchedTime, getDurationFromAPI } from "@/src/features/playlistLength/utils";

const mocks = vi.hoisted(() => ({
	getInnertubeClient: vi.fn<() => Promise<unknown>>()
}));

vi.mock("@/src/utils/youtube", () => ({ getInnertubeClient: mocks.getInnertubeClient }));

/**
 * COUPLING (plan 035's stated STOP condition, observed and reported rather than "fixed"):
 * `calculateWatchedTime` is only pure for `pageType === "playlist"`. The `"watch"` branch reads
 * `window.location.search` (to drop the current video) and `document.querySelector("video")`
 * (for the current playback position). The shims below pin that contract with the house
 * fake-global pattern — no product file was touched to make it testable.
 */
const stubWatchPage = (videoId: null | string, currentTime?: number): void => {
	vi.stubGlobal("window", { location: { search: videoId === null ? "" : `?v=${videoId}` } });
	vi.stubGlobal("document", {
		querySelector: (selector: string) =>
			selector === "video" && currentTime !== undefined ? { currentTime } : null
	});
};

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

describe("calculateWatchedTime", () => {
	const items = [
		{ duration: 100, progress: 10, videoId: "a" },
		{ duration: 999, progress: 3, videoId: "current" },
		{ duration: 50, progress: 7, videoId: "b" }
	];

	describe("playlist pages", () => {
		test("sums progress for the 'youtube' method, current video included", () => {
			expect(calculateWatchedTime("playlist", items, "youtube")).toBe(20);
		});

		// The method axis is a no-op on playlist pages: only `progress` is ever summed.
		test("sums the same progress for the 'duration' method", () => {
			expect(calculateWatchedTime("playlist", items, "duration")).toBe(20);
		});

		test("handles an empty playlist", () => {
			expect(calculateWatchedTime("playlist", [], "youtube")).toBe(0);
		});

		test("keeps a single item's fractional progress unrounded", () => {
			expect(
				calculateWatchedTime(
					"playlist",
					[{ duration: 60, progress: 42.75, videoId: "x" }],
					"youtube"
				)
			).toBe(42.75);
		});

		test("partially-watched item: only its progress counts, not its duration", () => {
			expect(
				calculateWatchedTime("playlist", [{ duration: 600, progress: 42, videoId: "x" }], "youtube")
			).toBe(42);
		});
	});

	describe("watch pages", () => {
		test("'youtube' method: sum of the other videos' progress plus the current position", () => {
			stubWatchPage("current", 2.5);
			expect(calculateWatchedTime("watch", items, "youtube")).toBe(19.5);
		});

		test("'duration' method: sum of the other videos' full durations plus the current position", () => {
			stubWatchPage("current", 2.5);
			expect(calculateWatchedTime("watch", items, "duration")).toBe(152.5);
		});

		test("adds 0 when there is no video element on the page", () => {
			stubWatchPage("current");
			expect(calculateWatchedTime("watch", items, "youtube")).toBe(17);
		});

		test("with no video id in the URL nothing is excluded from the sum", () => {
			stubWatchPage(null, 10);
			expect(calculateWatchedTime("watch", items, "youtube")).toBe(30);
		});

		// `videoId: null` matches a URL without `v=`, so such an item is treated as "current"
		// and dropped from the sum.
		test("a null-video-id item is treated as current when the URL has no v param", () => {
			stubWatchPage(null, 0);
			expect(
				calculateWatchedTime(
					"watch",
					[
						{ duration: 100, progress: 10, videoId: "a" },
						{ duration: 50, progress: 5, videoId: null }
					],
					"youtube"
				)
			).toBe(10);
		});

		test("handles an empty item list", () => {
			stubWatchPage("current", 7);
			expect(calculateWatchedTime("watch", [], "youtube")).toBe(7);
		});
	});
});

describe("getDurationFromAPI", () => {
	test("rejects a UU-prefixed playlist id before touching the API", async () => {
		await expect(getDurationFromAPI("UUabcdef")).rejects.toThrow(
			"API not supported for playlist ID: UUabcdef"
		);
		expect(mocks.getInnertubeClient).not.toHaveBeenCalled();
	});

	test("sums durations across the first page and its continuation", async () => {
		const secondPage = {
			has_continuation: false,
			videos: [{ duration: { seconds: 25 } }, { duration: {} }]
		};
		const firstPage = {
			getContinuation: () => Promise.resolve(secondPage),
			has_continuation: true,
			videos: [{ duration: { seconds: 100 } }, { duration: { seconds: 50 } }, { duration: {} }]
		};
		mocks.getInnertubeClient.mockResolvedValue({
			getPlaylist: () => Promise.resolve(firstPage)
		});

		await expect(getDurationFromAPI("PL123")).resolves.toBe(175);
	});

	test("returns 0 for an empty playlist", async () => {
		mocks.getInnertubeClient.mockResolvedValue({
			getPlaylist: () => Promise.resolve({ has_continuation: false, videos: [] })
		});

		await expect(getDurationFromAPI("PLempty")).resolves.toBe(0);
	});

	test("wraps an API failure with the playlist-duration error", async () => {
		mocks.getInnertubeClient.mockResolvedValue({
			getPlaylist: () => Promise.reject(new Error("network down"))
		});

		await expect(getDurationFromAPI("PLbroken")).rejects.toThrow(
			"Error fetching playlist duration:"
		);
	});
});
