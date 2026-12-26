import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter, scaleFrom720 } from "../viewport";
import { stagedScroll, stagedUrl, subjectInViewport } from "./feedScanHelpers";

export const hideShorts: FeatureDemo<"hideShorts"> = {
	featureId: "hideShorts",
	settings: {
		"hideShorts.channel.enabled": {
			/**
			 * Hide Shorts on channel pages: the channel's Shorts
			 * shelf is scrolled into frame, proven visible, then hidden. Shares
			 * featureId `hideShorts` (emit numbers the family).
			 */
			caption: "Hide Shorts on channel pages",
			id: "hideShortsChannel",
			pageType: "channel_home",
			run: async (page) => {
				const {
					hideShortsChannel: { bodyClass, selectors }
				} = hideFeatureSelectors;
				const shelf = page.locator(selectors[0]).first();
				await shelf.scrollIntoViewIfNeeded();
				await expectElementsNotHidden(page, selectors, { mode: "any" });
				await showCaption(page, "Shorts shelf sits on the channel page");
				await moveToViewportCenter(page);
				await page.waitForTimeout(2400);

				await enableFeature(page, "hideShorts.channel.enabled");

				await expectBodyWithClass(page, bodyClass);
				await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
				// The shelf dropped on camera; the caption swaps to the after-state.
				await showCaption(page, "The channel page has no Shorts now");

				await page.waitForTimeout(2000);
				await hideCaption(page);
			},
			siteKey: "hide-on-channel-pages"
		},
		"hideShorts.home.enabled": {
			/**
			 * Hide Shorts on the home feed: the shelf is scrolled
			 * into frame first, so its disappearance (and the feed closing the gap) is
			 * what the camera sees. Gates on both sides: the shelf must be visible
			 * BEFORE the enable — a home feed without a Shorts shelf would otherwise
			 * record a demo of nothing — and hidden after it.
			 */
			caption: "Hide Shorts on the home feed",
			id: "hideShortsHome",
			pageType: "home",
			run: async (page) => {
				const {
					hideShortsHome: { bodyClass, selectors }
				} = hideFeatureSelectors;
				// Before-state: get the shelf on camera and prove it is there. A feed
				// without a shelf fails here rather than recording a demo of nothing.
				const shelf = page.locator(selectors[0]).first();
				await shelf.scrollIntoViewIfNeeded();
				await expectElementsNotHidden(page, selectors, { mode: "any" });
				await showCaption(page, "Shorts shelf sits on the home feed");
				await moveToViewportCenter(page);
				await page.waitForTimeout(2400);

				await enableFeature(page, "hideShorts.home.enabled");

				// Sanity gates: the body class is the feature's own signal, and
				// requireMatch keeps the hide from passing vacuously on an empty feed.
				await expectBodyWithClass(page, bodyClass);
				await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
				// The shelf dropped on camera; the caption swaps to the after-state.
				await showCaption(page, "The home feed has no Shorts now");

				await page.waitForTimeout(2400);
				await hideCaption(page);
			},
			siteKey: "hide-on-home-feed"
		},
		"hideShorts.search.enabled": {
			/**
			 * Hide Shorts in search results: same two-sided pattern
			 * as the shipped hide-on-home demo. Shares featureId `hideShorts`, so the
			 * emit step numbers the family's files `-1..-N`. A search page without a
			 * Shorts row fails at `scrollIntoViewIfNeeded` by name.
			 */
			caption: "Hide Shorts in search results",
			id: "hideShortsSearch",
			pageType: "search",
			run: async (page) => {
				const {
					hideShortsSearch: { bodyClass, selectors }
				} = hideFeatureSelectors;
				const shelf = page.locator(selectors[0]).first();
				await shelf.scrollIntoViewIfNeeded();
				await expectElementsNotHidden(page, selectors, { mode: "any" });
				await showCaption(page, "Search results show a Shorts row");
				await moveToViewportCenter(page);
				await page.waitForTimeout(2400);

				await enableFeature(page, "hideShorts.search.enabled");

				await expectBodyWithClass(page, bodyClass);
				await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
				// The row dropped on camera; the caption swaps to the after-state.
				await showCaption(page, "Search results have no Shorts now");

				// Trailing beat: pad past the 4 s floor (the gates resolve fast).
				await page.waitForTimeout(3200);
				await hideCaption(page);
			},
			siteKey: "hide-in-search-results"
		},
		"hideShorts.sidebar.enabled": {
			/**
			 * Hide Shorts in the sidebar: the left rail's Shorts entry (mini guide
			 * when collapsed, full guide when expanded — both selectors are in the
			 * set) must be visible first, then the feature's body class drops it.
			 * The rail is always on camera, so no scrolling is needed. The old C
			 * note about zero selector matches did not hold (probe 2026-12-12: the
			 * mini-guide entry matches `a[title="Shorts"]`), and the per-surface
			 * switch is `hideShorts.sidebar.enabled` (not the feature-wide one).
			 */
			caption: "Hide Shorts in the sidebar",
			id: "hideShortsSidebar",
			pageType: "home",
			run: async (page) => {
				const {
					hideShortsSidebar: { bodyClass, selectors }
				} = hideFeatureSelectors;
				// Before-state: the Shorts entry is really in the rail — a build
				// without it would record a demo of nothing.
				await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
				await showCaption(page, "The sidebar still lists Shorts");
				await moveToViewportCenter(page);
				await page.waitForTimeout(2400);

				await enableFeature(page, "hideShorts.sidebar.enabled");

				await expectBodyWithClass(page, bodyClass);
				await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
				// The entry dropped on camera; the caption swaps to the after-state.
				await showCaption(page, "The sidebar has no Shorts now");

				await page.waitForTimeout(2400);
				await hideCaption(page);
			},
			siteKey: "hide-in-sidebar"
		},
		"hideShorts.subscriptions.enabled": {
			/**
			 * Hide Shorts on the subscriptions feed: the feed
			 * is a login wall, so `requiresAuth` gates the run on the profile existing
			 * (read-only feature — no round-trip needed). Same two-sided pattern as
			 * the shipped hide demos.
			 */
			caption: "Hide Shorts on the subscriptions feed",
			id: "hideShortsSubscriptions",
			pageType: "subscriptions",
			requiresAuth: true,
			run: async (page) => {
				const {
					hideShortsSubscriptions: { bodyClass, selectors }
				} = hideFeatureSelectors;
				const shelf = page.locator(selectors[0]).first();
				await shelf.scrollIntoViewIfNeeded();
				await expectElementsNotHidden(page, selectors, { mode: "any" });
				await showCaption(page, "The subscriptions feed shows a Shorts shelf");
				await moveToViewportCenter(page);
				await page.waitForTimeout(2400);

				await enableFeature(page, "hideShorts.subscriptions.enabled");

				await expectBodyWithClass(page, bodyClass);
				await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
				// The shelf dropped on camera; the caption swaps to the after-state.
				await showCaption(page, "The subscriptions feed has no Shorts now");

				await page.waitForTimeout(2200);
				await hideCaption(page);
			},
			siteKey: "hide-on-subscriptions-feed"
		},
		"hideShorts.videos.enabled": {
			/**
			 * Hide Shorts on watch pages: a Shorts entry in the
			 * recommendations (the reel shelf or a shorts-marked row) is scrolled into
			 * frame, proven visible, then hidden. Same two-sided gate as the other
			 * surfaces; a watch page with no Shorts entry fails by name instead of
			 * recording a demo of nothing.
			 */
			caption: "Hide Shorts on watch pages",
			id: "hideShortsVideos",
			pageType: "watch",
			run: async (page) => {
				const {
					hideShortsVideos: { bodyClass, selectors }
				} = hideFeatureSelectors;
				const staged = stagedScroll.get("hideShortsVideos");
				const stagedVideo = stagedUrl.get("hideShortsVideos");
				if (staged === undefined || stagedVideo === undefined)
					throw new Error("hideShortsVideos: setup staged no position");
				await page.goto(stagedVideo, { timeout: 60_000, waitUntil: "domcontentloaded" });
				await page.waitForTimeout(2000);
				await page.evaluate(({ above, y }) => window.scrollTo(0, Math.max(0, y - above)), {
					above: scaleFrom720(page, 400),
					y: staged
				});
				await page.waitForTimeout(600);
				let found = await subjectInViewport(page, selectors);
				for (let step = 0; step < 5 && !found; step++) {
					await page.mouse.wheel(0, scaleFrom720(page, 720));
					await page.waitForTimeout(650);
					found = await subjectInViewport(page, selectors);
				}
				if (!found)
					throw new Error("hideShortsVideos: staged Shorts entry missing from the fresh page");
				await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
				await showCaption(page, "A Shorts entry sits in the recommendations");
				await moveToViewportCenter(page);
				await page.waitForTimeout(2400);

				await enableFeature(page, "hideShorts.videos.enabled");

				await expectBodyWithClass(page, bodyClass);
				await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
				await showCaption(page, "The recommendations have no Shorts now");

				await page.waitForTimeout(2400);
				await hideCaption(page);
			},
			setup: async (page) => {
				const {
					hideShortsVideos: { selectors }
				} = hideFeatureSelectors;
				await navigateToPageType(page, "watch");
				// The fixture watch page may carry no Shorts entry at all: walk up
				// to six related videos, scanning a few screens on each, the same
				// way the paid-promotion setup hunts for its overlay.
				for (let video = 0; video < 6; video++) {
					await moveToViewportCenter(page, 6);
					for (let screen = 0; screen <= 5; screen++) {
						if (await subjectInViewport(page, selectors)) {
							stagedScroll.set("hideShortsVideos", await page.evaluate(() => window.scrollY));
							stagedUrl.set("hideShortsVideos", page.url());
							return;
						}
						if (screen < 5) {
							await page.mouse.wheel(0, scaleFrom720(page, 720));
							await page.waitForTimeout(650);
						}
					}
					const next = page
						.locator("#related a#video-title, #related ytd-compact-video-renderer a")
						.first();
					if ((await next.count()) === 0) break;
					await next.evaluate((el) => (el as HTMLAnchorElement).click()).catch(() => undefined);
					await page.waitForTimeout(3000);
				}
				throw new Error("hideShortsVideos: no Shorts entry on the fixture or 5 related videos");
			},
			siteKey: "hide-on-watch-pages"
		}
	}
};
