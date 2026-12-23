import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

/** Hide scrollbar: the bar takes layout width, so its exit widens the feed. */
export const hideScrollBar: DemoScenario = {
	caption: "Hide scrollbar",
	featureId: "hideScrollBar",
	id: "hideScrollBar",
	pageType: "home",
	run: async (page) => {
		// The classic scrollbar takes layout width, so "visible" reads as
		// documentElement narrower than the viewport.
		const scrollbarVisible = () =>
			page.evaluate(() => document.documentElement.clientWidth < window.innerWidth);

		await expect.poll(scrollbarVisible, { timeout: 15_000 }).toBe(true);
		await showCaption(page, "Watch the feed widen when the bar goes");
		await moveToViewportCenter(page);
		await page.waitForTimeout(2400);

		await enableFeature(page, "hideScrollBar.enabled");

		await expect.poll(scrollbarVisible, { timeout: 10_000 }).toBe(false);
		// The feed widening is the visible beat; hold it.
		await showCaption(page, "Scrollbar disappears and the feed gets wider");
		await page.waitForTimeout(3200);
		await hideCaption(page);
	},
	siteKey: "hide-scrollbar"
};
