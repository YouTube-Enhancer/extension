import type { Page } from "@playwright/test";

import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter, parkPointerAtLeftEdge } from "../viewport";

const {
	hideSidebarRecommendedVideos: { bodyClass, selectors }
} = hideFeatureSelectors;

/** The player's own box width: the geometry behind the expansion (spec's readPlayer). */
async function readPlayerWidth(page: Page): Promise<number> {
	return page.evaluate(() => {
		const player = document.querySelector<HTMLElement>("#movie_player");
		return player ? Math.round(player.getBoundingClientRect().width) : -1;
	});
}

/**
 * Whether the watch layout host carries YouTube's `theater` attribute.
 * Probed element: `ytd-watch-flexy` / `ytd-watch-grid` (the same read the
 * feature's own makeTheaterTask uses via isInTheaterMode, and the spec's gate).
 */
async function theaterOn(page: Page): Promise<boolean> {
	return page.evaluate(() => {
		const flexy = document.querySelector("ytd-watch-flexy");
		const grid = document.querySelector("ytd-watch-grid");
		return Boolean(flexy?.hasAttribute("theater") || grid?.hasAttribute("theater"));
	});
}

export const hideSidebarRecommendedVideos: FeatureDemo<"hideSidebarRecommendedVideos"> = {
	/**
	 * Hide recommended videos: the watch page's sidebar
	 * recommendations are scrolled into frame, proven visible, then hidden —
	 * same two-sided pattern as the other hide demos.
	 */
	base: {
		caption: "Hide recommended videos",
		id: "hideSidebarRecommendedVideos",
		pageType: "watch",
		run: async (page) => {
			const rail = page.locator(selectors[0]).first();
			await rail.scrollIntoViewIfNeeded();
			await expectElementsNotHidden(page, selectors, { mode: "any" });
			// Narration: the rail on camera before the enable.
			await showCaption(page, "The watch page shows sidebar recommendations");
			await moveToViewportCenter(page);
			await page.waitForTimeout(2000);

			// The enable is the visible change; narration rides through it.
			await showCaption(page, "Enable it and the recommendation rail hides");
			await enableFeature(page, "hideSidebarRecommendedVideos.enabled");

			await expectBodyWithClass(page, bodyClass);
			await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });

			// Trailing beat: pad past the 4 s floor.
			await page.waitForTimeout(3000);
			await hideCaption(page);
		},
		siteKey: "hide-recommended-videos"
	},
	featureId: "hideSidebarRecommendedVideos",
	settings: {
		/**
		 * Expand player to theater mode: with recommendations hidden, the
		 * expandPlayer option clicks YouTube's own size button into theater
		 * layout. Gates: the layout host's `theater` attribute (checked false
		 * before, so a persisted theater profile cannot pass vacuously) and
		 * the player box growing past its pre-enable width. Never enable
		 * automaticTheaterMode here: it owns the size button and this
		 * feature's expansion stays dormant while it is on.
		 */
		"hideSidebarRecommendedVideos.expandPlayer": {
			caption: "Expand player to theater mode",
			id: "expandPlayerToTheaterMode",
			pageType: "watch",
			requirements: ["autoPlay"],
			run: async (page) => {
				// Pre-gate: the page must start out of theater mode.
				await expect.poll(() => theaterOn(page), { timeout: 10_000 }).toBe(false);
				await parkPointerAtLeftEdge(page);

				// The sidebar laid out on camera before anything changes.
				const rail = page.locator(selectors[0]).first();
				await rail.scrollIntoViewIfNeeded();
				await expectElementsNotHidden(page, selectors, { mode: "any" });
				await showCaption(page, "Recommendations sit beside the player");
				await page.waitForTimeout(2000);

				const beforeWidth = await readPlayerWidth(page);
				await enableFeature(page, "hideSidebarRecommendedVideos.enabled");
				await expectBodyWithClass(page, bodyClass);
				await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
				// Middle beat: hiding alone leaves the player its normal width, so the
				// expansion that follows is visibly the expand option's doing.
				await showCaption(page, "Sidebar hidden, player stays narrow");
				await page.waitForTimeout(2000);

				// Narration rides through the expansion clicks.
				await showCaption(page, "Expand it and the player goes theater-wide");
				await enableFeature(page, "hideSidebarRecommendedVideos.expandPlayer");

				// Gate: theater attribute lands, and the box grows past its old width.
				await expect.poll(() => theaterOn(page), { timeout: 15_000 }).toBe(true);
				await expect
					.poll(() => readPlayerWidth(page), { timeout: 15_000 })
					.toBeGreaterThan(beforeWidth + 100);

				// Trailing beat: hold the wide layout on camera.
				await page.waitForTimeout(3000);
				await hideCaption(page);
			},
			siteKey: "expand-player-to-theater-mode"
		}
	}
};
