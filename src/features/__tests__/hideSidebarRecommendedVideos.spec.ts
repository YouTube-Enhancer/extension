import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/hideSidebarRecommendedVideos/index.metadata";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { hasAuthState } from "@/src/utils/_tests/auth";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { isInTheaterMode } from "@/src/utils/_tests/fullscreen";
import {
	navigateToPageType,
	spaNavigateBack,
	spaNavigateToHome
} from "@/src/utils/_tests/navigation";
import {
	loginRequiredPages,
	resolveNonTargetPage,
	resolvePageTypes
} from "@/src/utils/_tests/utils";
import {
	expect,
	test,
	verifyNavigationPersistence,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence
} from "@/tests/harness";

import { hideFeatureSelectors } from "./__generated__/hideFeatureSelectors";

const {
	hideSidebarRecommendedVideos: { bodyClass, selectors }
} = hideFeatureSelectors;

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const { home, live, watch } = pageTypeRecord;

/**
 * The sidebar laid out at its real width. Reading a baseline before this settles returns a
 * zero-width column mid-assembly, which is what made the first probe round report a collapse
 * that never happened.
 */
async function expectSidebarLaidOut(page: Page): Promise<void> {
	await expect
		.poll(
			async () =>
				page.evaluate(
					() =>
						document.querySelector<HTMLElement>("#columns #secondary")?.getBoundingClientRect()
							.width ?? 0
				),
			{ timeout: 15000 }
		)
		.toBeGreaterThan(100);
}

/** Expansion is theater mode: the layout host carrying the attribute is the observable. */
async function expectTheaterMode(page: Page, expected: boolean): Promise<void> {
	await expect.poll(async () => isInTheaterMode(page), { timeout: 30000 }).toBe(expected);
}

/** Player geometry behind the #1229 assertions: its box against the viewport. */
async function readPlayer(page: Page): Promise<{ gap: number; viewport: number; width: number }> {
	return await page.evaluate(() => {
		const player = document.querySelector<HTMLElement>("#movie_player");
		const { innerWidth: viewport } = window;
		if (!player) return { gap: -1, viewport, width: -1 };
		const rect = player.getBoundingClientRect();
		return {
			gap: Math.round(Math.abs(rect.left - (viewport - rect.right))),
			viewport,
			width: Math.round(rect.width)
		};
	});
}

test.describe("hideSidebarRecommendedVideos", () => {
	const assertOn = async (page: Page) => {
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expectElementsHidden(page, selectors);
	};
	const assertOff = async (page: Page) => {
		await expectBodyWithoutClass(page, bodyClass);
		await expectElementsNotHidden(page, selectors, { mode: "any" });
	};
	const assertOffClassOnly = (page: Page) => expectBodyWithoutClass(page, bodyClass);
	const subject = { assertOff, assertOn };

	for (const pageType of testPages) {
		test(`hides elements after navigation on ${pageType}`, async ({ page }) => {
			await verifyNavigationPersistence(
				page,
				pageType,
				"hideSidebarRecommendedVideos",
				subject,
				async (navPage) => {
					await navigateToPageType(navPage, home);
					await navigateToPageType(navPage, pageType);
				}
			);
		});
		test(`persists hide after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "hideSidebarRecommendedVideos", subject);
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "hideSidebarRecommendedVideos", subject);
		});
	}

	test(`drops the hide class when SPA navigating off ${watch} and restores it on return`, async ({
		page
	}) => {
		test.skip(
			!hasAuthState() && loginRequiredPages.includes(home),
			`the in-page hop lands on ${home}, which requires login`
		);
		await navigateToPageType(page, watch);
		await enableFeature(page, "hideSidebarRecommendedVideos.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expectElementsHidden(page, selectors);
		// In-page navigation drives yt-navigate-start/finish, so the includePages gate is re-evaluated without a document load.
		await spaNavigateToHome(page);
		await expectBodyWithoutClass(page, bodyClass, { timeout: 15000 });
		await spaNavigateBack(page, "watch");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expectElementsHidden(page, selectors);
	});
	test(`hides related videos on a live stream watch page`, async ({ page }) => {
		// A /watch URL whose player reports isLive resolves to the "live" page type. This test names live
		// literally on purpose: it is the pin for #1547, so reverting includePages to ["watch"] fails here
		// even though the metadata-derived battery would silently stop covering live.
		await navigateToPageType(page, live);
		const theaterBefore = await isInTheaterMode(page);
		await enableFeature(page, "hideSidebarRecommendedVideos.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		// The sidebar next to a stream renders late and sometimes only after a scroll (see
		// hideLiveStreamChat.spec.ts), so the body class above is the assertion that must hold; the selector
		// read below only bites when the list is present.
		await expectElementsHidden(page, selectors);
		// expandPlayer defaults off, so a live stream must not be expanded either: the chat keeps
		// the column and the player keeps its normal size.
		await expectTheaterMode(page, theaterBefore);
		await expect(page.locator("#columns #secondary")).not.toHaveCSS("display", "none");
	});
	test(`does not expand the player unless expandPlayer is enabled`, async ({ page }) => {
		// Plain watch (no playlist): the sidebar holds nothing but the list being hidden, which is
		// exactly the case where an unconditional expansion would fire - so this pins the default.
		// The column still collapses and the primary column reclaims its space; only the theater
		// expansion is opt-in.
		await navigateToPageType(page, watch, ["autoPlay"]);
		await expectSidebarLaidOut(page);
		await page.waitForTimeout(2000);
		const theaterBefore = await isInTheaterMode(page);
		const before = await readPlayer(page);
		await enableFeature(page, "hideSidebarRecommendedVideos.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expectElementsHidden(page, selectors);
		await page.waitForTimeout(2000);
		await expectTheaterMode(page, theaterBefore);
		await expect(page.locator("#columns #secondary")).toHaveCSS("display", "none", {
			timeout: 15000
		});
		await expect
			.poll(async () => (await readPlayer(page)).gap, { timeout: 15000 })
			.toBeLessThan(before.gap);
		const after = await readPlayer(page);
		expect(after.width).toBeLessThan(after.viewport - 100);
	});
	test(`keeps the sidebar when a playlist queue occupies it`, async ({ page }) => {
		// The default watch fixture is /watch?v=...&list=..., so the guard has teeth here: the queue
		// and the column keep their space while the related list still goes.
		await navigateToPageType(page, watch);
		await expectSidebarLaidOut(page);
		await page.waitForTimeout(2000);
		const theaterBefore = await isInTheaterMode(page);
		const before = await readPlayer(page);
		await enableFeature(page, "hideSidebarRecommendedVideos.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expectElementsHidden(page, selectors);
		await expect(page.locator("#columns #secondary")).not.toHaveCSS("display", "none");
		await expect(page.locator("ytd-playlist-panel-renderer")).toBeVisible();
		await expectTheaterMode(page, theaterBefore);
		const after = await readPlayer(page);
		expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(8);
	});
	test(`expands the player to the full viewport when expandPlayer is enabled`, async ({ page }) => {
		await navigateToPageType(page, watch, ["autoPlay"]);
		await expectSidebarLaidOut(page);
		await page.waitForTimeout(2000);
		const before = await readPlayer(page);
		await enableFeature(page, "hideSidebarRecommendedVideos.enabled");
		await enableFeature(page, "hideSidebarRecommendedVideos.expandPlayer");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expectElementsHidden(page, selectors);
		await expectTheaterMode(page, true);
		// Full-viewport width, on-page: theater spans the window and grows past the normal cap.
		await expect
			.poll(async () => (await readPlayer(page)).width, { timeout: 30000 })
			.toBeGreaterThan(before.width + 100);
		const expanded = await readPlayer(page);
		expect(expanded.gap).toBeLessThan(60);
	});
	test(`stops expanding when expandPlayer is turned off`, async ({ page }) => {
		await navigateToPageType(page, watch, ["autoPlay"]);
		await page.waitForTimeout(2000);
		const theaterBefore = await isInTheaterMode(page);
		await enableFeature(page, "hideSidebarRecommendedVideos.enabled");
		await enableFeature(page, "hideSidebarRecommendedVideos.expandPlayer");
		await expectTheaterMode(page, true);
		await disableFeature(page, "hideSidebarRecommendedVideos.expandPlayer");
		await expectTheaterMode(page, theaterBefore);
		// The hide itself is untouched: only the expansion was handed back.
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
	});
	test(`leaves theater mode alone when automaticTheaterMode is enabled`, async ({ page }) => {
		// Expand first (capture: not theater), then hand ownership to automatic theater mode, then
		// turn expandPlayer off. Without the guard, the restore would click theater back off and
		// automatic theater mode - its own retry already landed - would not click it on again.
		await navigateToPageType(page, watch, ["autoPlay"]);
		await enableFeature(page, "hideSidebarRecommendedVideos.enabled");
		await enableFeature(page, "hideSidebarRecommendedVideos.expandPlayer");
		await expectTheaterMode(page, true);
		await enableFeature(page, "automaticTheaterMode.enabled");
		await expectTheaterMode(page, true);
		await disableFeature(page, "hideSidebarRecommendedVideos.expandPlayer");
		await page.waitForTimeout(2500);
		await expectTheaterMode(page, true);
	});
	test(`should not hide sidebar recommended videos on non-target page`, async ({ page }) => {
		// The feature hides through the body class alone, and a channel page can carry hidden watch-layout sidebars
		// in its DOM, so the absent class is the whole assertion here.
		await verifyNonTargetSilence(page, nonTargetPage!, "hideSidebarRecommendedVideos", {
			...subject,
			assertOff: assertOffClassOnly
		});
	});
});
