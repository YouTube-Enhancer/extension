import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter, scaleFrom720 } from "../viewport";
import { scrollOneScreen, stagedScroll, subjectInViewport } from "./feedScanHelpers";

const { hideMembersOnlyVideos: feature } = hideFeatureSelectors;
// The members guard `:not(:has(...))` is a stylesheet condition, not a class token.
const bodyClass = feature.bodyClass.replace(/:not\(.*?\)$/, "");
const { selectors } = feature;

/**
 * Hide member-only videos: lock-badged tiles in a channel Videos grid. The
 * demo's designated page is the registry channel_videos fixture carrying
 * the `membersOnlyTiles` fixture capability (declared once in
 * `pageFixtures`, selected here by `requirements`); the declared
 * capability only VERIFIES a tile on that grid and stages its scroll
 * position on the SAME page — it never substitutes another feed/grid.
 * `run` starts on that grid, scrolls back to the verified tile, proves it
 * on camera, then enables and lets it vanish.
 */
export const hideMembersOnlyVideos: DemoScenario = {
	capabilities: ["membersOnlyTiles"],
	caption: "Hide member-only videos",
	designatedPageType: "channel_videos",
	featureId: "hideMembersOnlyVideos",
	id: "hideMembersOnlyVideos",
	pageType: "channel_videos",
	requirements: ["membersOnlyTiles"],
	run: async (page) => {
		const staged = stagedScroll.get("hideMembersOnlyVideos");
		if (staged === undefined)
			throw new Error("hideMembersOnlyVideos: capability staged no position");
		await page.evaluate(({ above, y }) => window.scrollTo(0, Math.max(0, y - above)), {
			above: scaleFrom720(page, 400),
			y: staged
		});
		await page.waitForTimeout(600);
		let found = await subjectInViewport(page, selectors);
		for (let step = 0; step < 5 && !found; step++) {
			await scrollOneScreen(page);
			found = await subjectInViewport(page, selectors);
		}
		if (!found)
			throw new Error("hideMembersOnlyVideos: staged member-only tile missing from the fresh grid");
		await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
		await showCaption(page, "Member-only videos sit in the grid");
		await moveToViewportCenter(page);
		await page.waitForTimeout(2400);

		await enableFeature(page, "hideMembersOnlyVideos.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, selectors, { requireMatch: true });
		await showCaption(page, "Member-only videos disappear from the grid");

		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "hide-member-only-videos"
};
