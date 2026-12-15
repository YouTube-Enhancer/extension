import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * These three are transitions, not states (maintainer direction): a
 * screenshot only shows the AFTER, and nobody remembers what the font,
 * the corners, or the time display looked like before — each demo now
 * shows both states in one clip (before → enable → after).
 */

/** The feature styles `body` with !important — its exact effect (titles keep their own font). */
function bodyFont(page: Page): Promise<string> {
	return page.evaluate(() => getComputedStyle(document.body).fontFamily);
}

/**
 * Custom font family: the default typeface on camera, the configured
 * Georgia family applied live — gate = the spec's style element plus the
 * computed family actually changing.
 */
export const customFontFamily: DemoScenario = {
	caption: "Custom font family",
	featureId: "customFontFamily",
	id: "customFontFamily",
	pageType: "home",
	run: async (page) => {
		const hasStyle = () => page.evaluate(() => !!document.getElementById("yte-custom-font-family"));
		await expect.poll(hasStyle, { timeout: 5_000 }).toBe(false);
		const before = await bodyFont(page);
		await showCaption(page, "The feed starts in YouTube's default font");
		// A long pre-beat: the default typeface has to read on camera
		// before the swap (the first cut was too short to notice).
		await page.waitForTimeout(2600);

		await showCaption(page, "Switch it on and Georgia takes over the feed");
		await setOption(page, "customFontFamily.fontFamily", "Georgia, serif");
		await enableFeature(page, "customFontFamily.enabled");
		await expect
			.poll(
				() =>
					page.evaluate(
						() => document.getElementById("yte-custom-font-family")?.textContent ?? null
					),
				{ timeout: 10_000 }
			)
			.toContain("font-family");
		// The computed family is the visible proof: inherited feed text
		// (metadata, descriptions) re-renders serif on camera.
		await expect.poll(() => bodyFont(page), { timeout: 10_000 }).not.toBe(before);
		await page.waitForTimeout(3600);
		await hideCaption(page);
	},
	siteKey: "custom-font-family"
};
