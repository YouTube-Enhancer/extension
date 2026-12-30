import type { Page } from "@playwright/test";

import { pageTypeRecord } from "@/src/utils/_tests/constants";
import {
	disableFeature,
	enableFeature,
	expectFeatureSilentOnNonTargetPage,
	setOption
} from "@/src/utils/_tests/features";
import { navigateToPageType, reloadPage } from "@/src/utils/_tests/navigation";
import {
	ensureCaptionsState,
	expectStableCaptionsState,
	getCaptionsState,
	waitForCaptionsAvailable
} from "@/src/utils/_tests/player";
import { expect, test } from "@/tests/harness";

const { home, watch } = pageTypeRecord;
// The menu-opening polls below outlast a slow player under load; the feature's own retry budget is 60 s.
const menuTimeout = 30_000;

async function closeFontSizeMenu(page: Page): Promise<void> {
	await page.keyboard.press("Escape").catch(() => {});
	await page.waitForTimeout(500);
}

/** Waits for the checked size to be the forced one. */
async function expectCheckedFontSize(page: Page, percent: string): Promise<void> {
	await expect
		.poll(async () => readCheckedFontSize(page), { timeout: menuTimeout })
		.toBe(`${percent}%`);
}

/** Picks a size the way a user does, through YouTube's own menu, so the control case starts from YouTube's state. */
async function manualFontSize(page: Page, percent: string): Promise<void> {
	await openFontSizeMenu(page);
	await page.evaluate((pct: string) => {
		[...document.querySelectorAll<HTMLElement>(".ytp-menuitem")]
			.find((item) => (item.textContent ?? "").trim().startsWith(`${pct}%`))
			?.click();
	}, percent);
	await closeFontSizeMenu(page);
}

/**
 * Opens player settings -> Subtitles/CC -> Options -> Font size, the same clicks a user makes
 * (the "Options" step is the panel-header `button.ytp-panel-options`, not a menu item). Each
 * step polls for its item because a fresh player renders the panel a beat after the click.
 */
async function openFontSizeMenu(page: Page): Promise<void> {
	const clickWhenPresent = async (pattern: string) => {
		await expect
			.poll(
				() =>
					page.evaluate((src: string) => {
						const rx = new RegExp(src, "i");
						return [...document.querySelectorAll<HTMLElement>(".ytp-menuitem")].some((item) =>
							rx.test(item.textContent ?? "")
						);
					}, pattern),
				{ timeout: menuTimeout }
			)
			.toBe(true);
		await page.evaluate((src: string) => {
			const rx = new RegExp(src, "i");
			[...document.querySelectorAll<HTMLElement>(".ytp-menuitem")]
				.find((item) => rx.test(item.textContent ?? ""))
				?.click();
		}, pattern);
	};
	await page
		.locator("#movie_player")
		.hover({ timeout: 5000 })
		.catch(() => {});
	await page.evaluate(() =>
		document.querySelector<HTMLElement>("button.ytp-settings-button")?.click()
	);
	// The gear click can land while the controls are still fading in and miss; while the
	// Subtitles/CC item is not listed and no settings panel is showing, click it again
	// (throttled, and never while a panel is up, where the gear would close it).
	let lastGearClick = Date.now();
	await expect
		.poll(
			async () => {
				const state = await page.evaluate(() => {
					const menu = document.querySelector<HTMLElement>(".ytp-settings-menu");
					const panelVisible =
						menu !== null &&
						menu.getClientRects().length > 0 &&
						getComputedStyle(menu).visibility !== "hidden";
					const hasCcItem = [...document.querySelectorAll<HTMLElement>(".ytp-menuitem")].some(
						(item) => /subtitles\/cc/i.test(item.textContent ?? "")
					);
					return { hasCcItem, panelVisible };
				});
				if (state.hasCcItem) return true;
				if (!state.panelVisible && Date.now() - lastGearClick > 2000) {
					lastGearClick = Date.now();
					await page.evaluate(() =>
						document.querySelector<HTMLElement>("button.ytp-settings-button")?.click()
					);
				}
				return false;
			},
			{ timeout: menuTimeout }
		)
		.toBe(true);
	await page.evaluate(() => {
		[...document.querySelectorAll<HTMLElement>(".ytp-menuitem")]
			.find((item) => /subtitles\/cc/i.test(item.textContent ?? ""))
			?.click();
	});
	await expect
		.poll(() => page.evaluate(() => document.querySelector("button.ytp-panel-options") !== null), {
			timeout: menuTimeout
		})
		.toBe(true);
	await page.evaluate(() =>
		document.querySelector<HTMLElement>("button.ytp-panel-options")?.click()
	);
	await clickWhenPresent("Font size");
	await expect.poll(async () => readCheckedFontSize(page), { timeout: menuTimeout }).not.toBeNull();
}

/** The percent label checked in YouTube's own Font size submenu, or null while it is not open. */
async function readCheckedFontSize(page: Page): Promise<null | string> {
	return page.evaluate(() => {
		const checked = [...document.querySelectorAll(".ytp-menuitem")].find(
			(item) => item.getAttribute("aria-checked") === "true"
		);
		return checked?.textContent?.trim() ?? null;
	});
}

/**
 * The increment YouTube persisted for the caption font size, or null when it has written none
 * yet. The feature's observable effect is this write (see the feature module for the probe
 * evidence): 50%=-2, 75%=-1, 100%=0, 150%=1, 200%=2, 300%=3, 400%=4.
 */
async function readFontSizeIncrement(page: Page): Promise<null | number> {
	return page.evaluate(() => {
		const raw = localStorage.getItem("yt-player-caption-display-settings");
		if (!raw) return null;
		try {
			const envelope = JSON.parse(raw) as { data?: string };
			if (typeof envelope.data !== "string") return null;
			const data = JSON.parse(envelope.data) as { fontSizeIncrement?: unknown };
			return typeof data.fontSizeIncrement === "number" ? data.fontSizeIncrement : null;
		} catch {
			return null;
		}
	});
}

/**
 * Navigates to the captioned watch fixture and waits for its track with a longer budget than
 * the shared helper's: a cold player can take well past 10 s to list tracks, and a skip on
 * that timing alone would silently drop the feature's main cases.
 */
async function stageCaptioned(page: Page): Promise<void> {
	await navigateToPageType(page, watch, ["captions"]);
	if (!(await waitForCaptionsAvailable(page, 30_000))) {
		// A cold or throttled player can take longer than the budget to list its tracks;
		// one fresh navigation distinguishes that from a video with no captions at all.
		await navigateToPageType(page, watch, ["captions"]);
		test.skip(!(await waitForCaptionsAvailable(page, 30_000)), "this video offers no captions");
	}
}

/** Skips when the video offers no captions or they cannot reach a known start state. */
async function stageCaptionedOff(page: Page): Promise<void> {
	await stageCaptioned(page);
	test.skip((await getCaptionsState(page)) === null, "the captions button reports no state");
	test.skip(
		!(await ensureCaptionsState(page, false)),
		"captions could not be turned off before the feature acts"
	);
}

test.describe("defaultSubtitleSize", () => {
	// Watch only: onEnable/onDisable have no live-vs-VOD branch, and the live captions hunt
	// costs minutes, like the watch-only cases in automaticallyEnableClosedCaptions.spec.ts.
	test(`applies the configured size when captions turn on on ${watch}`, async ({ page }) => {
		await stageCaptionedOff(page);
		await setOption(page, "defaultSubtitleSize.size", "200%");
		await enableFeature(page, "defaultSubtitleSize.enabled");
		await expect.poll(async () => readFontSizeIncrement(page), { timeout: 15_000 }).toBe(2);
		// Turning captions on loads the track, which is when YouTube reads the persisted size.
		test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
		await openFontSizeMenu(page);
		await expectCheckedFontSize(page, "200");
		await closeFontSizeMenu(page);
	});

	test(`persists the configured size after a full page reload on ${watch}`, async ({ page }) => {
		await stageCaptionedOff(page);
		await setOption(page, "defaultSubtitleSize.size", "200%");
		await enableFeature(page, "defaultSubtitleSize.enabled");
		await expect.poll(async () => readFontSizeIncrement(page), { timeout: 15_000 }).toBe(2);
		await reloadPage(page, watch);
		test.skip(!(await waitForCaptionsAvailable(page, 30_000)), "this video offers no captions");
		test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
		await openFontSizeMenu(page);
		await expectCheckedFontSize(page, "200");
		await closeFontSizeMenu(page);
	});

	test(`applies a changed size live on ${watch}`, async ({ page }) => {
		await stageCaptioned(page);
		test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
		await setOption(page, "defaultSubtitleSize.size", "200%");
		await enableFeature(page, "defaultSubtitleSize.enabled");
		await expect.poll(async () => readFontSizeIncrement(page), { timeout: 15_000 }).toBe(2);
		// Captions are on, so the config change also reloads the captions module to re-read
		// the persisted size instead of waiting for the next video. Wait for captions to
		// settle back on before driving the settings menu, so the menu is not read while
		// the module reload the feature started is still in flight.
		await setOption(page, "defaultSubtitleSize.size", "50%");
		await expect.poll(async () => readFontSizeIncrement(page), { timeout: 15_000 }).toBe(-2);
		await expectStableCaptionsState(page, true, { timeout: 15_000 });
		await openFontSizeMenu(page);
		await expectCheckedFontSize(page, "50");
		await closeFontSizeMenu(page);
	});

	test(`does not reset the size when disabled on ${watch}`, async ({ page }) => {
		await stageCaptionedOff(page);
		await setOption(page, "defaultSubtitleSize.size", "200%");
		await enableFeature(page, "defaultSubtitleSize.enabled");
		await expect.poll(async () => readFontSizeIncrement(page), { timeout: 15_000 }).toBe(2);
		await disableFeature(page, "defaultSubtitleSize.enabled");
		// onDisable deliberately leaves the persisted size alone; the feature just stops
		// writing it from the next load on.
		await expect.poll(async () => readFontSizeIncrement(page), { timeout: 10_000 }).toBe(2);
	});

	test(`leaves YouTube's size alone while the feature is off on ${watch}`, async ({ page }) => {
		await stageCaptioned(page);
		test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
		await manualFontSize(page, "100");
		await reloadPage(page, watch);
		test.skip(!(await waitForCaptionsAvailable(page, 30_000)), "this video offers no captions");
		test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
		await openFontSizeMenu(page);
		await expectCheckedFontSize(page, "100");
		await closeFontSizeMenu(page);
	});
});

test(`enabling on ${home}, a non-target page, raises no errors`, async ({ page }) => {
	await expectFeatureSilentOnNonTargetPage(page, "defaultSubtitleSize.enabled", home);
});
