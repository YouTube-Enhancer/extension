import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { parkPointerAtLeftEdge } from "../viewport";

/**
 * Automatic theater mode: the page morphs into theater
 * layout on enable — gate is the same attribute check the spec uses.
 * Before-gate included: a profile that persisted theater mode would make
 * this a no-op demo, and that must fail rather than record.
 */
export const automaticTheaterMode: DemoScenario = {
	caption: "Automatic theater mode",
	featureId: "automaticTheaterMode",
	id: "automaticTheaterMode",
	pageType: "watch",
	run: async (page) => {
		const theaterOn = () =>
			page.evaluate(() => {
				const flexy = document.querySelector("ytd-watch-flexy");
				const grid = document.querySelector("ytd-watch-grid");
				return Boolean(flexy?.hasAttribute("theater") || grid?.hasAttribute("theater"));
			});

		await expect.poll(theaterOn, { timeout: 10_000 }).toBe(false);
		await parkPointerAtLeftEdge(page);
		await showCaption(page, "The page starts in the default layout");
		await page.waitForTimeout(2000);

		await showCaption(page, "Turn it on and the player expands into theater");
		await enableFeature(page, "automaticTheaterMode.enabled");

		await expect.poll(theaterOn, { timeout: 15_000 }).toBe(true);
		// Trailing beat: let the reflow settle on camera (long enough to
		// clear the 4 s encode floor — the gates above resolve fast).
		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "automatic-theater-mode"
};
