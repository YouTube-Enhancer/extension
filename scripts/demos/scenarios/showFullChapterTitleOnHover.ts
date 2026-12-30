import type { Page } from "@playwright/test";

import {
	expectBodyWithClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Stated directly rather than read from __generated__/hideFeatureSelectors: that
 * generator only picks up directories prefixed "hide", so this feature falls out
 * of generation (the same note as in its spec). Both values mirror index.css.
 */
const bodyClass = "yte-show-full-chapter-title-on-hover";
/** SponsorBlock's injected line, and the YouTube row that must survive it. */
const sponsorBlockLine = ".ytp-tooltip .sponsorCategoryTooltip";
/** YouTube's own tooltip row: the feature wraps it to the whole title. */
const controlRow = ".ytp-tooltip-progress-bar-pill-title";

/**
 * Re-hovers the progress bar until the chapter tooltip is on screen with
 * our row inside it: the tooltip is hover-driven and dismisses itself, so
 * one `mouse.move` is not a stable surface to assert on (the spec's
 * staging, with the SponsorBlock line check swapped for our row).
 */
async function hoverUntilChapterRow(page: Page): Promise<void> {
	const bar = page.locator(".ytp-progress-bar");
	await expect
		.poll(
			async () => {
				const box = await bar.boundingBox();
				if (!box) return false;
				await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2, { steps: 4 });
				return page.evaluate(() => {
					const tip = document.querySelector(".ytp-tooltip.ytp-tooltip-progress-bar-style");
					if (!tip) return false;
					const rect = tip.getBoundingClientRect();
					return (
						rect.width > 0 &&
						rect.height > 0 &&
						!!tip.querySelector(".ytp-tooltip-progress-bar-pill-title")
					);
				});
			},
			{ intervals: [400], timeout: 20_000 }
		)
		.toBe(true);
}

/**
 * Re-hovers the progress bar until the tooltip and SponsorBlock's line are
 * both on screen (the spec's helper, verbatim): the line stays in the DOM
 * under display:none once our feature hides it, so the same poll stages
 * both sides of the enable.
 */
async function hoverUntilSponsorBlockLine(page: Page): Promise<void> {
	const bar = page.locator(".ytp-progress-bar");
	await expect
		.poll(
			async () => {
				const box = await bar.boundingBox();
				if (!box) return false;
				await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2, { steps: 4 });
				return page.evaluate(() => {
					const tip = document.querySelector(".ytp-tooltip.ytp-tooltip-progress-bar-style");
					if (!tip) return false;
					const rect = tip.getBoundingClientRect();
					return (
						rect.width > 0 && rect.height > 0 && !!tip.querySelector(".sponsorCategoryTooltip")
					);
				});
			},
			{ intervals: [400], timeout: 30_000 }
		)
		.toBe(true);
}

/**
 * Show full chapter title on hover: on a chaptered video the tooltip row
 * clips the title to one line, and the feature wraps it instead. The
 * SponsorBlock clip loads the real extension and proves the other half of
 * the feature: the duplicate line SponsorBlock adds to the same tooltip is
 * dropped while YouTube's timestamped row survives.
 */
export const showFullChapterTitleOnHover: FeatureDemo<"showFullChapterTitleOnHover"> = {
	base: {
		caption: "Show the full chapter title on hover",
		id: "showFullChapterTitleOnHover",
		pageType: "watch",
		requirements: ["chapters"],
		run: async (page) => {
			// Pinned off so the single-line before-state below is real.
			await disableFeature(page, "showFullChapterTitleOnHover.enabled");
			// Config beat: what the hover will change.
			await showCaption(page, "Chapters show a single title line on hover");
			await page.waitForTimeout(2000);
			await hideCaption(page);

			// Control gate: the tooltip row really shows before the enable, so the
			// wrapped title afterwards is the feature, not a tooltip that never appeared.
			await hoverUntilChapterRow(page);
			await expectElementsNotHidden(page, [controlRow], { mode: "any", requireMatch: true });
			// Rendered-height baseline: the single-line row before the enable.
			const controlBox = await page.locator(controlRow).first().boundingBox();
			const controlHeight = controlBox?.height ?? 0;

			await enableFeature(page, "showFullChapterTitleOnHover.enabled");
			await expectBodyWithClass(page, bodyClass, { timeout: 15000 });

			await showCaption(page, "The full chapter title wraps onto lines");
			await hoverUntilChapterRow(page);
			await expectElementsNotHidden(page, [controlRow], { mode: "any", requireMatch: true });
			// The feature's own rule (index.css): the row wraps instead of clipping.
			await expect(page.locator(controlRow).first()).toHaveCSS("white-space", "normal", {
				timeout: 5_000
			});
			// Rendered-height proof: wrapping onto multiple lines makes the row
			// taller than the single-line control. Fails loudly by design when
			// the fixture title cannot wrap (heights come back equal).
			const wrappedBox = await page.locator(controlRow).first().boundingBox();
			const wrappedHeight = wrappedBox?.height ?? 0;
			expect(wrappedHeight, "wrapped chapter title must render taller").toBeGreaterThan(
				controlHeight
			);

			// Trailing beat: hold the wrapped title on camera.
			await page.waitForTimeout(2000);
			await hideCaption(page);

			// Final gate: freshly staged and still wrapped; a feature that
			// never applied keeps the default single line and fails here.
			await hoverUntilChapterRow(page);
			await expectElementsNotHidden(page, [controlRow], { mode: "any", requireMatch: true });
			await expect(page.locator(controlRow).first()).toHaveCSS("white-space", "normal", {
				timeout: 5_000
			});
		},
		siteKey: "show-full-chapter-title-on-hover"
	},
	featureId: "showFullChapterTitleOnHover",
	settings: {
		"showFullChapterTitleOnHover.enabled": {
			/**
			 * With the real SponsorBlock extension loaded, its duplicate
			 * chapter line shows while our feature is off and is gone after
			 * the enable, while YouTube's timestamped row keeps showing.
			 * Shares the base clip's siteKey: the emit step numbers the
			 * family's files.
			 */
			caption: "Full chapter title drops the duplicate line",
			id: "showFullChapterTitleSb",
			pageType: "watch",
			requirements: ["chapters"],
			run: async (page) => {
				// Pinned off so the duplicate really renders in the control half.
				await disableFeature(page, "showFullChapterTitleOnHover.enabled");
				// Config beat: this clip is about the line SponsorBlock adds.
				await showCaption(page, "SponsorBlock adds a second chapter line");
				await page.waitForTimeout(2000);
				await hideCaption(page);

				// Control gate: with our feature off, YouTube really renders
				// SponsorBlock's line, so the hide below cannot pass because the
				// line never showed ("any" because SponsorBlock can leave a
				// second instance already collapsed).
				await hoverUntilSponsorBlockLine(page);
				await expectElementsNotHidden(page, [sponsorBlockLine], {
					mode: "any",
					requireMatch: true
				});
				await expectElementsNotHidden(page, [controlRow], { mode: "any", requireMatch: true });

				await enableFeature(page, "showFullChapterTitleOnHover.enabled");
				await expectBodyWithClass(page, bodyClass, { timeout: 15000 });

				await showCaption(page, "Our tooltip drops the duplicate line");
				await hoverUntilSponsorBlockLine(page);
				await expectElementsHidden(page, [sponsorBlockLine], {
					mode: "all",
					requireMatch: true
				});
				await expectElementsNotHidden(page, [controlRow], { mode: "any", requireMatch: true });
				await expect(page.locator(controlRow).first()).toHaveCSS("white-space", "normal", {
					timeout: 5_000
				});

				// Trailing beat: hold the cleaned tooltip on camera.
				await page.waitForTimeout(2000);
				await hideCaption(page);

				// Final gate: freshly staged, the duplicate stays hidden while
				// our full title keeps showing; a feature that never applied
				// fails on the hidden line.
				await hoverUntilSponsorBlockLine(page);
				await expectElementsHidden(page, [sponsorBlockLine], {
					mode: "all",
					requireMatch: true
				});
				await expect(page.locator(controlRow).first()).toHaveCSS("white-space", "normal", {
					timeout: 5_000
				});
			},
			siteKey: "show-full-chapter-title-on-hover",
			sponsorBlock: true
		}
	}
};
