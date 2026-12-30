import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { viewportSize } from "../viewport";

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

		// Park the real pointer on the scrollbar track at the right edge,
		// so the bar's disappearance happens under the cursor.
		const parkOnScrollbarTrack = async () => {
			const { height, width } = viewportSize(page);
			await page.mouse.move(width - 2, height / 2, { steps: 12 });
		};

		await expect.poll(scrollbarVisible, { timeout: 15_000 }).toBe(true);
		await showCaption(page, "Watch the feed widen when the bar goes");
		await parkOnScrollbarTrack();
		await page.waitForTimeout(2400);

		await enableFeature(page, "hideScrollBar.enabled");

		await expect.poll(scrollbarVisible, { timeout: 10_000 }).toBe(false);
		// The feed widening is the visible beat; hold it with the pointer
		// still on the (now gone) track at the right edge.
		await parkOnScrollbarTrack();
		await showCaption(page, "Scrollbar disappears and the feed gets wider");
		await page.waitForTimeout(3200);
		await hideCaption(page);
	},
	siteKey: "hide-scrollbar"
};
