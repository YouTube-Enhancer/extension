import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/seekbarHeight/index.metadata";
import { expectBodyWithClass, expectBodyWithoutClass } from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import {
	disableFeature,
	enableFeature,
	loadDefaultConfig,
	setOption
} from "@/src/utils/_tests/features";
import {
	navigateToPageType,
	spaNavigateBack,
	spaNavigateToHome,
	spaNavigateToRelatedVideo
} from "@/src/utils/_tests/navigation";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	enterPage,
	expect,
	test,
	verifyDefaults,
	verifyLoadsAtDefaults,
	verifyNavigationPersistence,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence,
	verifyShippedDefaults
} from "@/tests/harness";

const { live, watch } = pageTypeRecord;
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
/**
 * Probed on today's player (issue #848, December 2026): the native bar measures 6px and the
 * scrubber thumb 12px wide, on watch and live alike. The reporter's script sets 30px, which is
 * also the shipped default.
 */
const CONFIGURED_BAR_HEIGHT = "30px";
const NATIVE_BAR_HEIGHT = "6px";
const NATIVE_THUMB_WIDTH = "12px";
const THUMB_HIDDEN_WIDTH = "0px";

type SeekbarState = {
	/** Computed height of `.ytp-progress-bar`; null on pages without a player (a non-target page). */
	barHeight: null | string;
	heightClass: boolean;
	heightVar: string;
	hideThumbClass: boolean;
	/** Computed border radius; the fitted dot must stay a circle (50%), the native one is 6px. */
	thumbRadius: null | string;
	/** Computed width of `.ytp-scrubber-button`; null wherever the bar itself is absent. */
	thumbWidth: null | string;
};

type ThumbLayout = {
	/** 0 = the dot's layout box is vertically centered inside the bar (probe-derived). */
	centerYDelta: number;
	thumbHeight: number;
	thumbWidth: number;
};

/** The feature's two writes (body classes, height custom property) plus the effect on the player. */
async function readSeekbarState(page: Page): Promise<SeekbarState> {
	return page.evaluate(() => {
		// Probed selectors: both exist on the current watch and live players; shorts keeps the bar
		// in the DOM but collapsed to 0x0, which is why shorts is not in includePages.
		const bar = document.querySelector(".ytp-progress-bar");
		const thumb = document.querySelector(".ytp-progress-bar .ytp-scrubber-button");
		return {
			barHeight: bar ? getComputedStyle(bar).height : null,
			heightClass: document.body.classList.contains("yte-seekbar-height"),
			heightVar: document.documentElement.style.getPropertyValue("--yte-seekbar-height"),
			hideThumbClass: document.body.classList.contains("yte-seekbar-height-hide-thumb"),
			thumbRadius: thumb ? getComputedStyle(thumb).borderRadius : null,
			thumbWidth: thumb ? getComputedStyle(thumb).width : null
		};
	});
}

/**
 * Layout geometry of the dot inside the bar, read through offset* so it ignores the dot's
 * scale(0)/scale(1) show-hide transform (YouTube keeps `.ytp-scrubber-button` scaled to 0 until
 * it shows it, which collapses getBoundingClientRect to a point). Probed expectations: the fitted
 * dot is min(2 x height, 30px) and vertically centered - centerYDelta 0 - at every height.
 */
async function readThumbLayout(page: Page): Promise<null | ThumbLayout> {
	return page.evaluate(() => {
		const bar = document.querySelector<HTMLElement>(".ytp-progress-bar");
		const container = document.querySelector<HTMLElement>(".ytp-scrubber-container");
		const thumb = document.querySelector<HTMLElement>(".ytp-progress-bar .ytp-scrubber-button");
		if (!bar || !container || !thumb) return null;
		// thumb flows at the container's origin; the container is positioned inside the bar.
		const thumbTopRelBar = container.offsetTop + thumb.offsetTop;
		return {
			centerYDelta: thumbTopRelBar + thumb.offsetHeight / 2 - bar.offsetHeight / 2,
			thumbHeight: thumb.offsetHeight,
			thumbWidth: thumb.offsetWidth
		};
	});
}

/** Enabled observable: both writes landed and the player renders them (tall bar, thumb at 0). */
const assertOn = async (page: Page): Promise<void> => {
	await expectBodyWithClass(page, "yte-seekbar-height", { timeout: 15000 });
	await expectBodyWithClass(page, "yte-seekbar-height-hide-thumb", { timeout: 15000 });
	await expect
		.poll(() => readSeekbarState(page), { timeout: 15000 })
		.toMatchObject({
			barHeight: CONFIGURED_BAR_HEIGHT,
			heightVar: CONFIGURED_BAR_HEIGHT,
			thumbWidth: THUMB_HIDDEN_WIDTH
		});
};
/**
 * Disabled observable: neither write survives and the bar sits at its native geometry. The height
 * checks only run where a player exists, so the same subject serves the non-target page.
 */
const assertOff = async (page: Page): Promise<void> => {
	await expectBodyWithoutClass(page, "yte-seekbar-height", { timeout: 15000 });
	await expectBodyWithoutClass(page, "yte-seekbar-height-hide-thumb", { timeout: 15000 });
	await expect
		.poll(() => readSeekbarState(page), { timeout: 10000 })
		.toMatchObject({ heightVar: "" });
	const { barHeight, thumbWidth } = await readSeekbarState(page);
	if (barHeight !== null) {
		expect(barHeight, "the bar must be back at its native height").toBe(NATIVE_BAR_HEIGHT);
		expect(thumbWidth, "the scrubber thumb must be back at its native width").toBe(
			NATIVE_THUMB_WIDTH
		);
	}
};

test.describe("seekbarHeight", () => {
	const subject = { assertOff, assertOn };
	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults("seekbarHeight");
	});

	// The issue's script hard-codes 30px and always removes the thumb; the shipped config has to
	// reproduce that out of the box.
	test("ships the issue's 30px height with the thumb hidden", async () => {
		expect(await loadDefaultConfig()).toMatchObject({
			seekbarHeight: { enabled: false, height: 30, hideThumb: true }
		});
	});

	for (const pageType of testPages) {
		test(`loads ${pageType} cleanly at its defaults`, async ({ page }) => {
			await verifyLoadsAtDefaults(page, pageType);
		});
	}

	test("raises no errors on a non-target page", async ({ page }) => {
		test.skip(nonTargetPage === undefined, "every page type belongs to this feature");
		if (!nonTargetPage) return;
		await verifyNonTargetSilence(page, nonTargetPage, "seekbarHeight", subject);
	});

	// Fresh page with the shipped defaults, before any enable: no class, no variable, and the bar
	// is still at the native 6px.
	test(`applies nothing at its defaults on ${watch}`, async ({ page }) => {
		await verifyDefaults(page, watch, subject);
	});

	test(`raises the seek bar and hides the scrubber thumb on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "seekbarHeight.height", 30);
		await enableFeature(page, "seekbarHeight.enabled");
		await assertOn(page);
	});

	test(`updates the rendered bar height when the setting changes on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "seekbarHeight.enabled");
		await assertOn(page);
		await setOption(page, "seekbarHeight.height", 45);
		await expect
			.poll(() => readSeekbarState(page), { timeout: 10000 })
			.toMatchObject({ barHeight: "45px", heightVar: "45px" });
	});

	// Two independent settings: with hideThumb off the tall bar stays and the dot comes back -
	// fitted to the configured height instead of staying the fixed native 12px that looks tiny in
	// a 30px bar. Probe-derived expectations: diameter = min(2 x height, 30px), vertically
	// centered (centerYDelta 0), still a circle (50% radius) - exact at 30 (default), 60 (max)
	// and 6 (minimum, where the formula must reproduce the native 12px dot exactly).
	test(`keeps and fits the scrubber dot when hideThumb is off on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "seekbarHeight.hideThumb", false);
		await enableFeature(page, "seekbarHeight.enabled");
		await expectBodyWithClass(page, "yte-seekbar-height", { timeout: 15000 });
		await expectBodyWithoutClass(page, "yte-seekbar-height-hide-thumb", { timeout: 15000 });
		// Default 30px bar: the 30px dot is inscribed in it, centered, round.
		await expect
			.poll(() => readSeekbarState(page), { timeout: 15000 })
			.toMatchObject({
				barHeight: CONFIGURED_BAR_HEIGHT,
				thumbRadius: "50%",
				thumbWidth: "30px"
			});
		await expect
			.poll(() => readThumbLayout(page), { timeout: 10000 })
			.toEqual({
				centerYDelta: 0,
				thumbHeight: 30,
				thumbWidth: 30
			});
		// Maximum 60px bar: the dot holds the 30px cap and recenters in the taller bar.
		await setOption(page, "seekbarHeight.height", 60);
		await expect
			.poll(() => readSeekbarState(page), { timeout: 10000 })
			.toMatchObject({ barHeight: "60px", thumbRadius: "50%", thumbWidth: "30px" });
		await expect
			.poll(() => readThumbLayout(page), { timeout: 10000 })
			.toEqual({
				centerYDelta: 0,
				thumbHeight: 30,
				thumbWidth: 30
			});
		// Minimum 6px bar: min(2 x 6, 30) = 12px - the native geometry, centered as native is.
		await setOption(page, "seekbarHeight.height", 6);
		await expect
			.poll(() => readSeekbarState(page), { timeout: 10000 })
			.toMatchObject({
				barHeight: NATIVE_BAR_HEIGHT,
				thumbRadius: "50%",
				thumbWidth: NATIVE_THUMB_WIDTH
			});
		await expect
			.poll(() => readThumbLayout(page), { timeout: 10000 })
			.toEqual({
				centerYDelta: 0,
				thumbHeight: 12,
				thumbWidth: 12
			});
	});

	// Control: switching the feature off has to give the page back, not just drop the class.
	test(`restores the native bar and thumb when disabled on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "seekbarHeight.enabled");
		await assertOn(page);
		await disableFeature(page, "seekbarHeight.enabled");
		await assertOff(page);
	});

	test(`persists after full page reload on ${watch}`, async ({ page }) => {
		await verifyReloadPersistence(page, watch, "seekbarHeight", subject);
	});

	test(`re-applies after disable then re-enable on ${watch}`, async ({ page }) => {
		await verifyReEnableCycle(page, watch, "seekbarHeight", subject);
	});

	// A genuine in-page navigation to another video: the navigation manager's yt-navigate hooks
	// run instead of a fresh document load, so the effect has to be re-asserted by onNavigate.
	test(`persists after navigation to a related video on ${watch}`, async ({ page }) => {
		await verifyNavigationPersistence(page, watch, "seekbarHeight", subject, (navPage) =>
			spaNavigateToRelatedVideo(navPage)
		);
	});

	// includePages gate: leaving watch drops the styling, returning restores it, no reload either way.
	test(`drops the styling off-watch and restores it on return on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "seekbarHeight.enabled");
		await assertOn(page);
		await spaNavigateToHome(page);
		await assertOff(page);
		await spaNavigateBack(page, watch);
		await assertOn(page);
	});

	// The live player is the same #movie_player with the same progress bar (probed), so the
	// effect is asserted there too; enterPage skips when the fixture channel has nothing on air.
	test(`raises the seek bar on ${live}`, async ({ page }) => {
		await enterPage(page, live);
		await setOption(page, "seekbarHeight.height", 30);
		await enableFeature(page, "seekbarHeight.enabled");
		await assertOn(page);
	});
});
