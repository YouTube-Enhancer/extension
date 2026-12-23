import { describe, expect, test } from "vitest";

import { MAX_WATCH_LATER_PAGES, walkWatchLaterPage } from "./saveActions";

const VIDEO_ID = "abc123def45";

describe("walkWatchLaterPage", () => {
	test("finds setVideoId nested three levels deep", () => {
		const page = {
			level1: {
				level2: {
					level3: {
						setVideoId: "sid-1",
						videoId: VIDEO_ID
					}
				}
			}
		};
		expect(walkWatchLaterPage(page, VIDEO_ID)).toEqual({
			continuationTokens: [],
			setVideoId: "sid-1"
		});
	});

	test("returns null and the page's continuation tokens when the row is not on it", () => {
		const page = {
			contents: [
				{
					continuationItemRenderer: {
						continuationEndpoint: {
							continuationCommand: {
								request: "CONTINUATION_REQUEST_TYPE_BROWSE",
								token: "tok-1"
							}
						}
					}
				}
			]
		};
		// The token is reachable through both browse-continuation shapes; it must still be one page.
		expect(walkWatchLaterPage(page, VIDEO_ID)).toEqual({
			continuationTokens: ["tok-1"],
			setVideoId: null
		});
	});

	test("collects multiple tokens, and the paging bound is the caller-side loop's cap", () => {
		const page = {
			entries: [
				{
					continuationItemRenderer: {
						continuationEndpoint: { continuationCommand: { token: "tok-A" } }
					}
				},
				{ continuationCommand: { token: "tok-B" } }
			]
		};
		const { continuationTokens } = walkWatchLaterPage(page, VIDEO_ID);
		expect([...continuationTokens].sort()).toEqual(["tok-A", "tok-B"]);
		// The removal loop requests at most this many pages before its honest failure message.
		expect(MAX_WATCH_LATER_PAGES).toBe(5);
	});

	test("a page with neither the row nor continuations yields nothing (the caller throws)", () => {
		expect(walkWatchLaterPage({ contents: [] }, VIDEO_ID)).toEqual({
			continuationTokens: [],
			setVideoId: null
		});
	});
});
