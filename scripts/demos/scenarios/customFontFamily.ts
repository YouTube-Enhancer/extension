import type { Page } from "@playwright/test";

import { disableFeature, enableFeature, setOption } from "@/src/utils/_tests/features";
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
 *
 * Watch-page probing (2026-12-29) found no leaf text that inherits body's
 * font there: description, metadata and title all specify their own
 * families, so a watch variant would show no change at all. The visible
 * effect is confined to inherited small text (feed metadata lines), so
 * this clip stays on home, zooms the browser so those lines read at 720p,
 * and frames them identically before/after.
 */
export const customFontFamily: DemoScenario = {
	caption: "Custom font family",
	featureId: "customFontFamily",
	id: "customFontFamily",
	pageType: "home",
	run: async (page) => {
		const hasStyle = () => page.evaluate(() => !!document.getElementById("yte-custom-font-family"));
		await disableFeature(page, "customFontFamily.enabled");
		await expect.poll(hasStyle, { timeout: 5_000 }).toBe(false);
		// Zoom in (three steps: 100% -> 150%) so the small inherited metadata
		// lines are legible in the recorded frame; titles specify their own
		// font and never change, which is exactly the contrast on screen.
		for (let i = 0; i < 3; i++) {
			await page.keyboard.press("Control++");
			await page.waitForTimeout(300);
		}
		// Frame a metadata line center-screen (evaluate scroll: the first match can sit in a
		// hidden renderer clone that a locator visibility wait would hang on at this zoom).
		await page.evaluate(() => {
			document
				.querySelector("ytd-video-meta-block span, #metadata-line span")
				?.scrollIntoView({ block: "center" });
		});
		await page.waitForTimeout(600);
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
		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "custom-font-family"
};
