import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/hidePlayButtonTooltip/index.metadata";
import { expectBodyWithClass, expectBodyWithoutClass } from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType, spaNavigateToRelatedVideo } from "@/src/utils/_tests/navigation";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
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

import { hideFeatureSelectors } from "./__generated__/hideFeatureSelectors";

const {
	hidePlayButtonTooltip: { bodyClass }
} = hideFeatureSelectors;
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);

/**
 * The hide is keyed off both the body class and YouTube's autohide state (index.css:
 * `body.yte-hide-play-button-tooltip #movie_player.ytp-autohide .ytp-tooltip:not(...)`).
 *
 * Probe finding (issue #1323): YouTube keeps one shared .ytp-tooltip element as a direct child
 * of #movie_player, swapping its text/classes per control, and it stays display:block under
 * ytp-autohide when the hover ends without a real pointer-leave (window blur/refocus). So the
 * assertions force the autohide class and check that element, and the plain-vs-excluded
 * fixtures below pin the exclusions for our own button tooltips (.yte-button-tooltip) and the
 * chapter tooltip (.ytp-tooltip-progress-bar-style), which must not be hidden by this feature.
 */
const PLAIN_TOOLTIP_ID = "yte-hide-play-button-tooltip-probe";
const BUTTON_TOOLTIP_ID = "yte-hide-play-button-tooltip-button-probe";
const CHAPTER_TOOLTIP_ID = "yte-hide-play-button-tooltip-chapter-probe";

async function ensureTooltipFixtures(page: Page): Promise<boolean> {
	return page.evaluate(
		({ buttonId, chapterId, plainId }) => {
			const player = document.querySelector("#movie_player");
			if (!player) return false;
			const make = (id: string, className: string, text: string) => {
				if (document.getElementById(id)) return;
				const el = document.createElement("div");
				el.id = id;
				el.className = className;
				el.textContent = text;
				player.appendChild(el);
			};
			make(plainId, "ytp-tooltip ytp-bottom", "Pause");
			make(buttonId, "yte-button-tooltip ytp-tooltip ytp-bottom", "Feature");
			make(chapterId, "ytp-tooltip ytp-tooltip-progress-bar-style", "Chapter");
			return true;
		},
		{ buttonId: BUTTON_TOOLTIP_ID, chapterId: CHAPTER_TOOLTIP_ID, plainId: PLAIN_TOOLTIP_ID }
	);
}

async function forceAutohide(page: Page): Promise<void> {
	await page.evaluate(() => {
		document.querySelector("#movie_player")?.classList.add("ytp-autohide");
	});
}

test.describe("hidePlayButtonTooltip", () => {
	const assertOn = async (page: Page) => {
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		if (!(await ensureTooltipFixtures(page))) return;
		await forceAutohide(page);
		await expect(page.locator(`#${PLAIN_TOOLTIP_ID}`)).toHaveCSS("display", "none");
		// Exclusions: this feature must not hide other features' tooltips.
		await expect(page.locator(`#${BUTTON_TOOLTIP_ID}`)).not.toHaveCSS("display", "none");
		await expect(page.locator(`#${CHAPTER_TOOLTIP_ID}`)).not.toHaveCSS("display", "none");
	};
	const assertOff = async (page: Page) => {
		await expectBodyWithoutClass(page, bodyClass);
		if (!(await ensureTooltipFixtures(page))) return;
		await forceAutohide(page);
		await expect(page.locator(`#${PLAIN_TOOLTIP_ID}`)).not.toHaveCSS("display", "none");
	};
	const subject = { assertOff, assertOn };

	for (const pageType of testPages) {
		test(`hides stuck play button tooltip on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "hidePlayButtonTooltip.enabled");
			await assertOn(page);
		});
		test(`does not hide play button tooltip by default on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});
		test(`persists after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "hidePlayButtonTooltip", subject);
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "hidePlayButtonTooltip", subject);
		});
		test(`hides play button tooltip after navigation on ${pageType}`, async ({ page }) => {
			await verifyNavigationPersistence(
				page,
				pageType,
				"hidePlayButtonTooltip",
				subject,
				(navPage) => spaNavigateToRelatedVideo(navPage)
			);
		});
		test(`real hovered tooltip shows normally, then hides under autohide on ${pageType}`, async ({
			page
		}) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "hidePlayButtonTooltip.enabled");
			await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
			await ensurePlayerControlsVisible(page, pageType);
			const play = page.locator(".ytp-play-button").first();
			await expect(play).toBeAttached({ timeout: 30_000 });
			await play.hover({ force: true });
			const tooltip = page
				.locator(
					"#movie_player .ytp-tooltip:not(.yte-button-tooltip):not(.ytp-tooltip-progress-bar-style)"
				)
				.first();
			await expect(tooltip).toBeAttached({ timeout: 15_000 });
			// Without autohide the tooltip is a normal control tooltip and must stay visible:
			// the feature only acts once the controls themselves have auto-hidden.
			await expect(tooltip).not.toHaveCSS("display", "none");
			await forceAutohide(page);
			await expect(tooltip).toHaveCSS("display", "none");
		});
	}

	test(`should not hide play button tooltip on non-target page`, async ({ page }) => {
		await verifyNonTargetSilence(page, nonTargetPage!, "hidePlayButtonTooltip", {
			assertOff: (page) => expectBodyWithoutClass(page, bodyClass)
		});
	});
});
