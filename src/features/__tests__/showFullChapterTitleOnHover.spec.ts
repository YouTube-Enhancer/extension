import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/showFullChapterTitleOnHover/index.metadata";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType, spaNavigateToRelatedVideo } from "@/src/utils/_tests/navigation";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	expect,
	test,
	verifyDefaults,
	verifyNavigationPersistence,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence
} from "@/tests/harness";

// Stated directly rather than read from __generated__/hideFeatureSelectors: that
// generator only picks up directories prefixed "hide" and body classes prefixed
// "yte-hide-", so renaming this feature to match its settings label dropped it out
// of generation. Loosening those rules to key off behaviour instead of naming did
// include it, but also pulled in scrollWheelVolumeControl, which is not a hide
// feature, so the generator was left untouched. Both values mirror index.css.
const bodyClass = "yte-show-full-chapter-title-on-hover";
const selectors = [".ytp-tooltip-title.sponsorCategoryTooltip"];

/** SponsorBlock's injected line, and the YouTube row that must survive it. */
const sponsorBlockLine = ".ytp-tooltip .sponsorCategoryTooltip";
const controlRow = ".ytp-tooltip-progress-bar-pill-title";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);

/**
 * The feature has two effects. The body-class lifecycle is asserted against the real extension for
 * every case below. The SponsorBlock half is covered separately in
 * `showFullChapterTitleOnHover with SponsorBlock`, which loads the real extension rather than
 * standing in for it.
 */
test.describe("showFullChapterTitleOnHover", () => {
	const assertOn = async (page: Page) => {
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expectElementsHidden(page, selectors);
	};
	const assertOff = (page: Page) => expectBodyWithoutClass(page, bodyClass);
	const subject = { assertOff, assertOn };

	for (const pageType of testPages) {
		test(`shows full chapter title on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "showFullChapterTitleOnHover.enabled");
			await assertOn(page);
		});
		test(`does not show full chapter title by default on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});
		test(`persists after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "showFullChapterTitleOnHover", subject);
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "showFullChapterTitleOnHover", subject);
		});
		test(`shows full chapter title after navigation on ${pageType}`, async ({ page }) => {
			await verifyNavigationPersistence(
				page,
				pageType,
				"showFullChapterTitleOnHover",
				subject,
				(navPage) => spaNavigateToRelatedVideo(navPage)
			);
		});
	}

	test(`should not show full chapter title on non-target page`, async ({ page }) => {
		await verifyNonTargetSilence(page, nonTargetPage!, "showFullChapterTitleOnHover", subject);
	});
});

/**
 * Loads the real SponsorBlock instead of stubbing the element it injects, so the assertion covers
 * the DOM SponsorBlock actually produces rather than the DOM this spec assumes it produces. A stub
 * stays green when upstream renames its class; this cannot.
 *
 * Scoped to its own describe because `sponsorBlock` is a context option: opting in here loads the
 * extension for these tests only, leaving the rest of the suite on the single-extension launch.
 *
 * The tooltip is hover-driven and dismisses itself, so one `mouse.move` is not a stable surface to
 * assert on. Each poll re-hovers and only settles once both the tooltip and SponsorBlock's line are
 * genuinely on screen, which is what makes the display assertions below meaningful rather than a
 * read of a collapsed tooltip.
 */
test.describe("showFullChapterTitleOnHover with SponsorBlock", () => {
	test.use({ sponsorBlock: true });

	/** Re-hovers the progress bar until the tooltip and SponsorBlock's line are both on screen. */
	const hoverUntilSponsorBlockLine = async (page: Page): Promise<void> => {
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
	};

	test(`removes the duplicate line real SponsorBlock adds`, async ({ page }) => {
		// The chaptered fixture: the tooltip this feature fixes only exists on a chaptered video.
		await navigateToPageType(page, "watch", ["chapters"]);

		await hoverUntilSponsorBlockLine(page);
		// With the feature off, YouTube renders SponsorBlock's line: without this the assertion
		// below could pass because the element was never shown in the first place. "any" rather than
		// "all" because SponsorBlock can leave a second instance already collapsed.
		await expectElementsNotHidden(page, [sponsorBlockLine], { mode: "any", requireMatch: true });
		await expectElementsNotHidden(page, [controlRow], { mode: "any", requireMatch: true });

		await enableFeature(page, "showFullChapterTitleOnHover.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });

		await hoverUntilSponsorBlockLine(page);
		// SponsorBlock's line goes away, including the instance that was visible a moment ago...
		await expectElementsHidden(page, [sponsorBlockLine], { mode: "all", requireMatch: true });
		// ...and the timestamped row it duplicates is untouched.
		await expectElementsNotHidden(page, [controlRow], { mode: "any", requireMatch: true });

		// Hiding the line was not enough on its own: SponsorBlock also shifts the tooltip and its
		// wrapper by ~13px to make room for it, which left a 23px gap under the thumbnail where
		// YouTube leaves ~10px. The transforms have to go as well, so assert the gap itself.
		const gap = await page.evaluate(() => {
			const tip = [
				...document.querySelectorAll(".ytp-tooltip.ytp-tooltip-progress-bar-style")
			].find((el) => {
				const r = el.getBoundingClientRect();
				return r.width > 0 && r.height > 0;
			});
			if (!tip) return null;
			const bg = tip.querySelector(".ytp-tooltip-bg");
			const pill = tip.querySelector(".ytp-tooltip-progress-bar-pill");
			if (!bg || !pill) return null;
			return Math.round(pill.getBoundingClientRect().y - bg.getBoundingClientRect().bottom);
		});
		// null means the tooltip was never on screen: fail loudly rather than let a missing reading
		// pass as a small gap.
		if (gap === null) throw new Error("tooltip was not visible while measuring the gap");
		// Upper bound only. The symptom was 23px against YouTube's ~10px, and the exact figure moves
		// with thumbnail height, so the assertion targets the symptom rather than a number. The lower
		// end is deliberately unbounded: a wrapped two-line title grows the pill upward from a
		// bottom-anchored position, which measures -5px while painting nothing over the thumbnail.
		expect(gap).toBeLessThan(16);
	});
});
