import type { Page } from "@playwright/test";

import { deepDarkPreset, deepDarkPresets } from "@/src/deepDarkPresets";
import { expectFeatureButtonToBeIn, expectToStay } from "@/src/utils/_tests/assertions";
import { pageTypeRecord, placementRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature, setOption } from "@/src/utils/_tests/features";
import { navigateToPageType, spaNavigateToRelatedVideo } from "@/src/utils/_tests/navigation";
import { deepDarkCssID } from "@/src/utils/constants";
import {
	DEEP_DARK_COLORS_ATTRIBUTE,
	DEEP_DARK_PRESET_ATTRIBUTE
} from "@/src/utils/deep-dark-theme/dom";
import { READY_ATTR } from "@/src/utils/embedded/instanceLiveness";
import {
	expect,
	test,
	verifyNavigationPersistence,
	verifyReEnableCycle,
	verifyReloadPersistence
} from "@/tests/harness";

const { shorts, watch } = pageTypeRecord;
const { below } = placementRecord;

const customBackground = "#123456";
const customBackgroundRgb = "rgb(18, 52, 86)";
const customMainColor = "#ff00ff";

/** deepDarkMaterial paints `html` from `--main-background`, so this is the cheapest proof the sheet is live rather than inert. */
async function getHtmlBackgroundColor(page: Page): Promise<string> {
	return page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
}

test.describe("deepDarkCSS", () => {
	// The sheet count is the feature's whole observable: enable appends exactly one <style>, disable removes it.
	const assertOn = (page: Page) =>
		expect
			.poll(async () => await page.locator(`#${deepDarkCssID}`).count(), { timeout: 15000 })
			.toBe(1);
	const assertOff = (page: Page) =>
		expect
			.poll(async () => await page.locator(`#${deepDarkCssID}`).count(), { timeout: 5000 })
			.toBe(0);
	const subject = { assertOff, assertOn };

	// The feature only appends/removes a <style> in document.head and has no page-specific branch, so one non-watch shell is enough.
	test("should inject deep dark CSS on shorts", async ({ page }) => {
		await navigateToPageType(page, shorts);
		await enableFeature(page, "deepDarkCSS.enabled");
		await expect
			.poll(async () => await page.locator(`#${deepDarkCssID}`).count(), { timeout: 10000 })
			.toBe(1);
	});
	test("should work on re-enable after disable on watch", async ({ page }) => {
		await verifyReEnableCycle(page, watch, "deepDarkCSS", subject);
	});
	test("persists deep dark CSS after full page reload on watch", async ({ page }) => {
		await verifyReloadPersistence(page, watch, "deepDarkCSS", subject);
	});
	// All pages: the feature declares no includePages, so the case is the effect surviving an SPA
	// navigation rather than re-arm on a new page type.
	test("deep dark CSS persists after navigation on watch", async ({ page }) => {
		await verifyNavigationPersistence(page, watch, "deepDarkCSS", subject, async (navPage) => {
			// A genuine in-page navigation to another video; the style tag lives in document.head, which
			// the navigation keeps, so the assertion observes what the navigation produced.
			await spaNavigateToRelatedVideo(navPage);
		});
	});
	test("applies every bundled preset on watch", async ({ page }) => {
		test.setTimeout(180_000);
		await navigateToPageType(page, watch);
		await enableFeature(page, "deepDarkCSS.enabled");
		await expect
			.poll(async () => await page.locator(`#${deepDarkCssID}`).count(), { timeout: 10000 })
			.toBe(1);
		const initialContent = await page.locator(`#${deepDarkCssID}`).textContent();
		expect(initialContent).toContain("#00adee");
		for (const preset of deepDarkPreset) {
			if (preset === "Custom") continue;
			const mainColor = /--main-color:\s*([^;]+);/.exec(deepDarkPresets[preset])?.[1]?.trim();
			expect(mainColor, `${preset} declares --main-color`).toBeTruthy();
			await setOption(page, "deepDarkCSS.preset", preset);
			await expect
				.poll(async () => page.locator(`#${deepDarkCssID}`).textContent(), { timeout: 5000 })
				.toMatch(new RegExp(`--main-color:\\s*${mainColor}`));
		}
	});
	test("applies the Custom preset colors to the injected CSS on watch", async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "deepDarkCSS.preset", "Custom");
		await setOption(page, "deepDarkCSS.colors.mainColor", customMainColor);
		await setOption(page, "deepDarkCSS.colors.mainBackground", customBackground);
		await enableFeature(page, "deepDarkCSS.enabled");
		// The preset loop above skips "Custom", so getDeepDarkCustomThemeStyle is only exercised here.
		await expect
			.poll(async () => page.locator(`#${deepDarkCssID}`).textContent(), { timeout: 10000 })
			.toMatch(/--main-color:\s*#ff00ff/);
		expect(await page.locator(`#${deepDarkCssID}`).textContent()).toMatch(
			/--main-background:\s*#123456/
		);
		await setOption(page, "deepDarkCSS.colors.mainColor", "#00ff88");
		await expect
			.poll(async () => page.locator(`#${deepDarkCssID}`).textContent(), { timeout: 10000 })
			.toMatch(/--main-color:\s*#00ff88/);
		expect(await page.locator(`#${deepDarkCssID}`).textContent()).not.toMatch(
			/--main-color:\s*#ff00ff/
		);
	});
	test("maps every Custom preset colour to its own variable in the injected CSS on watch", async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "deepDarkCSS.preset", "Custom");
		await enableFeature(page, "deepDarkCSS.enabled");
		await expect
			.poll(async () => page.locator(`#${deepDarkCssID}`).count(), { timeout: 10000 })
			.toBe(1);
		// Each key feeds one custom property; a key wired to the wrong variable, or dropped, would leave a stale value.
		const colours = {
			colorShadow: "#101010",
			dimmerText: "#202020",
			hoverBackground: "#303030",
			mainBackground: "#404040",
			mainColor: "#505050",
			mainText: "#606060",
			secondBackground: "#707070"
		} as const;
		for (const [key, colour] of Object.entries(colours)) {
			await setOption(page, `deepDarkCSS.colors.${key}`, colour);
		}
		const expectations: [string, RegExp][] = [
			["colorShadow", /--shadow:\s*0 1px 0\.5px #101010/],
			["dimmerText", /--dimmer-text:\s*#202020/],
			["hoverBackground", /--hover-background:\s*#303030/],
			["mainBackground", /--main-background:\s*#404040/],
			["mainColor", /--main-color:\s*#505050/],
			["mainText", /--main-text:\s*#606060/],
			["secondBackground", /--second-background:\s*#707070/]
		];
		await expect
			.poll(async () => page.locator(`#${deepDarkCssID}`).textContent(), { timeout: 10000 })
			.toMatch(expectations[6][1]);
		const css = (await page.locator(`#${deepDarkCssID}`).textContent()) ?? "";
		for (const [key, pattern] of expectations) {
			expect(css, `${key} reaches the sheet`).toMatch(pattern);
		}
		// The data attribute carries the same colours for the button icon colouring.
		await expect(page.locator("html")).toHaveAttribute(DEEP_DARK_COLORS_ATTRIBUTE, /#707070/);
	});
	test("repaints the page background while enabled on watch", async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "deepDarkCSS.preset", "Custom");
		await setOption(page, "deepDarkCSS.colors.mainBackground", customBackground);
		await enableFeature(page, "deepDarkCSS.enabled");
		// Counting or reading the style tag cannot tell an applied sheet from an inert one; the painted colour can.
		await expect
			.poll(async () => getHtmlBackgroundColor(page), { timeout: 15000 })
			.toBe(customBackgroundRgb);
		await disableFeature(page, "deepDarkCSS.enabled");
		await expect
			.poll(async () => getHtmlBackgroundColor(page), { timeout: 10000 })
			.not.toBe(customBackgroundRgb);
	});
	test("applies bundled and custom themes when inline styles are blocked", async ({ page }) => {
		const fixture = "https://www.youtube.com/";
		await page.route(fixture, (route) =>
			route.fulfill({
				body: "<!doctype html><html dark><head></head><body></body></html>",
				contentType: "text/html",
				headers: { "Content-Security-Policy": "style-src 'self'" }
			})
		);
		await page.goto(fixture);
		await expect(page.locator("html")).toHaveAttribute(READY_ATTR, /.+/);
		await setOption(page, "deepDarkCSS.preset", "Deep-Dark");
		await enableFeature(page, "deepDarkCSS.enabled");
		await expect.poll(() => getHtmlBackgroundColor(page)).toBe("rgb(17, 17, 17)");

		await setOption(page, "deepDarkCSS.preset", "Custom");
		await setOption(page, "deepDarkCSS.colors.mainBackground", customBackground);
		await expect.poll(() => getHtmlBackgroundColor(page)).toBe(customBackgroundRgb);

		await disableFeature(page, "deepDarkCSS.enabled");
		await expect.poll(() => getHtmlBackgroundColor(page)).toBe("rgba(0, 0, 0, 0)");
	});
	test("sets, updates and clears the html deep dark data attributes on watch", async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "deepDarkCSS.preset", "Deep-Dark");
		await enableFeature(page, "deepDarkCSS.enabled");
		// getDeepDarkData reads these attributes to resolve button colours, so they are the feature's second output.
		await expect(page.locator("html")).toHaveAttribute(DEEP_DARK_PRESET_ATTRIBUTE, "Deep-Dark", {
			timeout: 10000
		});
		await expect(page.locator("html")).not.toHaveAttribute(DEEP_DARK_COLORS_ATTRIBUTE, /.*/);
		await setOption(page, "deepDarkCSS.preset", "Custom");
		await setOption(page, "deepDarkCSS.colors.mainColor", customMainColor);
		await expect(page.locator("html")).toHaveAttribute(DEEP_DARK_PRESET_ATTRIBUTE, "Custom", {
			timeout: 10000
		});
		await expect(page.locator("html")).toHaveAttribute(
			DEEP_DARK_COLORS_ATTRIBUTE,
			new RegExp(customMainColor),
			{ timeout: 10000 }
		);
		await disableFeature(page, "deepDarkCSS.enabled");
		await expect(page.locator("html")).not.toHaveAttribute(DEEP_DARK_PRESET_ATTRIBUTE, /.*/, {
			timeout: 10000
		});
		await expect(page.locator("html")).not.toHaveAttribute(DEEP_DARK_COLORS_ATTRIBUTE, /.*/);
	});
	test("recolors below player button icons for light and dark backgrounds on watch", async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "screenshotButton.button.placement", below);
		await enableFeature(page, "screenshotButton.button.enabled");
		await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
		await enableFeature(page, "deepDarkCSS.enabled");
		await setOption(page, "deepDarkCSS.preset", "Custom");
		// updateButtonsIconColor only touches the below player container, and resolveContrastColor picks the icon colour
		// from --main-background, so a light background must flip the stroke to black.
		await setOption(page, "deepDarkCSS.colors.mainBackground", "#FFFFFF");
		await expect(page.locator("#yte-feature-screenshotButton-button svg")).toHaveAttribute(
			"stroke",
			"#000000",
			{ timeout: 15000 }
		);
		await setOption(page, "deepDarkCSS.colors.mainBackground", "#000000");
		await expect(page.locator("#yte-feature-screenshotButton-button svg")).toHaveAttribute(
			"stroke",
			"#FFFFFF",
			{ timeout: 15000 }
		);
	});
	test("does not inject deep dark CSS before it is enabled on watch", async ({ page }) => {
		await navigateToPageType(page, watch);
		await expectToStay(async () => page.locator(`#${deepDarkCssID}`).count(), 0, { page });
	});
	test("does not inject deep dark CSS when the preset changes while disabled on watch", async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await disableFeature(page, "deepDarkCSS.enabled");
		// onConfigChange runs for disabled features too; only the deepDarkCSSExists guard keeps the sheet out of the page.
		await setOption(page, "deepDarkCSS.preset", "Dracula");
		await expectToStay(async () => page.locator(`#${deepDarkCssID}`).count(), 0, { page });
	});
});
