import type { Page } from "@playwright/test";

import { expectBodyWithClass, expectBodyWithoutClass } from "@/src/utils/_tests/assertions";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

const bodyClass = "yte-hide-play-button-tooltip";

/** Polls until the control bar has faded (the autohide the tooltip must outlive or follow). */
async function expectChromeFaded(page: Page): Promise<void> {
	await expect
		.poll(
			async () => {
				const opacity = await readChromeOpacity(page);
				return opacity !== null && opacity < 0.05;
			},
			{ timeout: 10_000 }
		)
		.toBe(true);
}

/**
 * Forces YouTube's autohide state on `#movie_player`. The natural trigger for the stuck
 * tooltip is OS focus loss/refocus (issue #1323), which headless recording cannot
 * reproduce; the forced class is exactly the state probed in the spec, where the shared
 * tooltip stayed `display:block` under `ytp-autohide` with the feature off.
 */
async function forceAutohide(page: Page, on: boolean): Promise<void> {
	await page.evaluate((state) => {
		document.querySelector("#movie_player")?.classList.toggle("ytp-autohide", state);
	}, on);
}

/** Hovers the real play button until its tooltip is displayed (spec's proven gesture). */
async function hoverPlayUntilTooltipShows(page: Page): Promise<void> {
	const play = page.locator(".ytp-play-button").first();
	await expect(play).toBeAttached({ timeout: 30_000 });
	await play.hover({ force: true });
	await expect(playTooltip(page)).toBeAttached({ timeout: 15_000 });
	await expect(playTooltip(page)).not.toHaveCSS("display", "none");
}

/**
 * The one shared player tooltip (probe: a single `.ytp-tooltip` direct child of
 * `#movie_player`, text-swapped per control; our own button tooltips and the chapter
 * tooltip carry the excluded classes).
 */
function playTooltip(page: Page) {
	return page
		.locator(
			"#movie_player .ytp-tooltip:not(.yte-button-tooltip):not(.ytp-tooltip-progress-bar-style)"
		)
		.first();
}

/** Computed opacity of the control bar (the spec/showControlsWhileScrubbing read). */
async function readChromeOpacity(page: Page): Promise<null | number> {
	return page.evaluate(() => {
		const chrome = document.querySelector(".ytp-chrome-bottom");
		return chrome ? Number(getComputedStyle(chrome).opacity) : null;
	});
}

/**
 * Hide play button tooltip on auto-hide, told stock-first: hovering Play shows the tooltip,
 * then the controls auto-hide and the tooltip lingers on screen; with the feature on it
 * hides together with the controls. Every beat gates on the shared tooltip element's
 * computed display plus the chrome's faded opacity, so a dead feature fails the run.
 */
export const hidePlayButtonTooltip: DemoScenario = {
	caption: "Hide play button tooltip on auto-hide",
	featureId: "hidePlayButtonTooltip",
	id: "hidePlayButtonTooltip",
	pageType: "watch",
	run: async (page) => {
		// Beat 1 (stock): tooltip shows, controls fade, tooltip lingers.
		await disableFeature(page, "hidePlayButtonTooltip.enabled");
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });
		await hoverPlayUntilTooltipShows(page);
		await showCaption(page, "The tooltip lingers after the controls fade");
		await forceAutohide(page, true);
		await expectChromeFaded(page);
		await expect(playTooltip(page)).not.toHaveCSS("display", "none");
		await page.waitForTimeout(1200);
		await hideCaption(page);

		// Beat 2 (feature on): same gesture, tooltip hides with the controls.
		await forceAutohide(page, false);
		await enableFeature(page, "hidePlayButtonTooltip.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await hoverPlayUntilTooltipShows(page);
		await showCaption(page, "With the feature on, it fades with them");
		await forceAutohide(page, true);
		await expect(playTooltip(page)).toHaveCSS("display", "none", { timeout: 10_000 });
		await expectChromeFaded(page);
		await page.waitForTimeout(1800);
		await forceAutohide(page, false);
		await hideCaption(page);
	},
	siteKey: "hide-play-button-tooltip"
};
