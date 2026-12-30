import type { Page } from "@playwright/test";

import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/** A four-digit year: what an exact date carries and a relative one never does. */
const YEAR_PATTERN = /\b\d{4}\b/;

type InfoLineDateState = {
	/** Text of the feature's replacement span, null when none is showing. */
	exact: null | string;
	/** The feature's hide marker sits on YouTube's date carrier. */
	hidden: boolean;
	/** YouTube's own relative date ("3 years ago") is still on screen. */
	relative: boolean;
};

/**
 * The info line's date state, read through the showExactUploadDate spec's
 * selectors: which carrier is showing, whether ours replaced it, and whether
 * the relative text is still visible. Card dates and the page's own tooltip
 * are left out: the clip tells the info line story only, and the tooltip
 * needs a hover before it renders.
 */
async function readInfoLineDate(page: Page): Promise<InfoLineDateState> {
	return page.evaluate(() => {
		const RELATIVE = /^(?:Streamed\s+)?\d+\s*\S+\s+ago$/i;
		const scope = document.querySelector("ytd-watch-info-text");
		const hidden = document.querySelector("[data-yte-upload-date-hidden]");
		const exactSpan = hidden?.nextElementSibling ?? null;
		const exact =
			exactSpan && exactSpan.getClientRects().length > 0
				? (exactSpan.textContent ?? "").trim()
				: null;
		let relative = false;
		if (scope) {
			const animated = scope.querySelector<HTMLElement>("#date-text");
			const animatedRelative =
				!!animated &&
				(animated.textContent ?? "").trim() !== "" &&
				animated.getClientRects().length > 0;
			const line = scope.querySelector<HTMLElement>("#info");
			let staticRelative = false;
			if (line) {
				for (const el of line.querySelectorAll<HTMLElement>("span")) {
					const text = (el.textContent ?? "").trim();
					if (
						text &&
						RELATIVE.test(text) &&
						el.getClientRects().length > 0 &&
						!el.hasAttribute("data-yte-upload-date-hidden")
					) {
						staticRelative = true;
						break;
					}
				}
			}
			relative = animatedRelative || staticRelative;
		}
		return { exact, hidden: !!hidden, relative };
	});
}

/**
 * Show exact upload date: the watch info line dates the video by how long ago
 * it was posted, and the feature swaps that for the calendar date. The control
 * gate runs first so "the text became a date" cannot pass on a page that never
 * showed a relative date to begin with.
 */
export const showExactUploadDate: DemoScenario = {
	caption: "Show exact upload date",
	featureId: "showExactUploadDate",
	id: "showExactUploadDate",
	pageType: "watch",
	run: async (page) => {
		// Pinned off: the control half is this page's own relative date.
		await disableFeature(page, "showExactUploadDate.enabled");
		await showCaption(page, "The info line dates the video by how long ago");
		// Dwell so the opening narration can be read while the info line settles.
		await page.waitForTimeout(2000);

		// Frame the info line once, before either state, so both beats share
		// the same framing (no scrolling between them).
		await page.locator("ytd-watch-info-text").scrollIntoViewIfNeeded();

		// Control: YouTube's own relative date is the thing being replaced.
		await expect
			.poll(() => readInfoLineDate(page), { timeout: 20_000 })
			.toMatchObject({ hidden: false, relative: true });

		await showCaption(page, "One toggle swaps it for the exact upload date");
		await enableFeature(page, "showExactUploadDate.enabled");

		// Sanity gate: our carrier is hidden, our span shows a year, and the
		// relative text is gone from view.
		await expect
			.poll(
				async () => {
					const state = await readInfoLineDate(page);
					return (
						state.hidden &&
						!state.relative &&
						state.exact !== null &&
						YEAR_PATTERN.test(state.exact) &&
						!/ago/i.test(state.exact)
					);
				},
				{ message: "the exact upload date never replaced the relative one", timeout: 30_000 }
			)
			.toBe(true);

		// Trailing beat: the narration needs its window past the gate.
		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	siteKey: "show-exact-upload-date"
};
