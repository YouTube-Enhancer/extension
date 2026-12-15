import type { Page } from "@playwright/test";

import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

const {
	hidePlaylistRecommendations: { bodyClass, selectors }
} = hideFeatureSelectors;

/**
 * The maintainer's long playlist: the recommendations section only
 * renders at the very bottom, after the lazy item batches (probe:
 * absent at100 items, visible at204 /26000 px — two end-jumps). The
 * clip therefore carries the goto and the end-jumps (the relaxed30 s
 * cap fits them), then runs the standard hide beat: section really on
 * camera → enable → it vanishes.
 */
const PLAYLIST_URL = "https://www.youtube.com/playlist?list=PLA-lApStgDt8";

/** True when either recommendations selector has a visible, in-viewport match. */
async function recommendationsVisible(page: Page): Promise<boolean> {
	return page.evaluate(
		(list) =>
			list.some((selector) =>
				Array.from(document.querySelectorAll<HTMLElement>(selector)).some((el) => {
					const style = getComputedStyle(el);
					if (style.display === "none" || style.visibility === "hidden") return false;
					const rect = el.getBoundingClientRect();
					return (
						rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0
					);
				})
			),
		[...selectors]
	);
}

export const hidePlaylistRecommendations: DemoScenario = {
	caption: "Hide playlist recommendations",
	featureId: "hidePlaylistRecommendations",
	id: "hidePlaylistRecommendations",
	pageType: "playlist",
	run: async (page) => {
		await page.goto(PLAYLIST_URL, { timeout: 60_000, waitUntil: "domcontentloaded" });
		await showCaption(page, "Jumping to the end of the playlist");
		await page.waitForTimeout(3500);
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });

		// Jump to the end until the lazy batches bring the section in.
		let visible = false;
		for (let jump = 0; jump < 6 && !visible; jump++) {
			await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
			await page.waitForTimeout(1500);
			visible = await recommendationsVisible(page);
		}
		if (!visible) {
			throw new Error("the playlist recommendations never rendered at the bottom");
		}
		// Section on camera: the caption clears so it never covers the subject.
		await hideCaption(page);
		// Section genuinely on camera before the enable.
		await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
		await page.waitForTimeout(1400);

		await enableFeature(page, "hidePlaylistRecommendations.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
		// Section gone from the bottom; the caption narrates the absence.
		await showCaption(page, "Recommendations section disappears");

		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	siteKey: "hide-playlist-recommendations"
};
