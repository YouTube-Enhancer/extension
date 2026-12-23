import type { Page } from "@playwright/test";

import type { PageType } from "@/src/features/_registry/types";

import { hasAuthState } from "@/src/utils/_tests/auth";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import { toggleFullscreen } from "@/src/utils/_tests/fullscreen";
import {
	navigateToPageType,
	reloadPage,
	spaNavigateBack,
	spaNavigateToHome
} from "@/src/utils/_tests/navigation";
import { loginRequiredPages } from "@/src/utils/_tests/utils";
import { expect, test, verifyDefaults, verifyReEnableCycle } from "@/tests/harness";

// The feature has no page-specific branch; an explicit page set avoids running every test on all 11 page types.
const testPages: PageType[] = ["watch"];
const { home, watch } = pageTypeRecord;

const overflowSpacerId = "yte-test-overflow-spacer";
const hideScrollBarStyleId = "yte-hide-scroll-bar";

async function expectScrollbarHidden(page: Page): Promise<void> {
	await expect(page.locator(`#${hideScrollBarStyleId}`)).toBeAttached();
	await expect
		.poll(() => page.evaluate(() => document.documentElement.clientWidth >= window.innerWidth), {
			timeout: 10000
		})
		.toBe(true);
	// The width/color rule on the non-html boxes: ytd-app is the box
	// restoreFullscreenScrolling makes scrollable in fullscreen, and the Linux
	// probe showed it was the only box whose bar ever painted over the video -
	// the html-only rule never covered it.
	await expect
		.poll(() =>
			page.evaluate(() => {
				const el = document.querySelector("ytd-app");
				return el ? getComputedStyle(el).getPropertyValue("scrollbar-width") : "absent";
			})
		)
		.toBe("none");
}
async function expectScrollbarVisible(page: Page): Promise<void> {
	await expect(page.locator(`#${hideScrollBarStyleId}`)).not.toBeAttached();
	await expect
		.poll(() => page.evaluate(() => document.documentElement.clientWidth >= window.innerWidth), {
			timeout: 10000
		})
		.toBe(false);
	// Default-off must leave the box's own scrollbar alone (computed default is
	// "auto"), otherwise the feature would be leaking into the defaults.
	await expect
		.poll(() =>
			page.evaluate(() => {
				const el = document.querySelector("ytd-app");
				return el ? getComputedStyle(el).getPropertyValue("scrollbar-width") : "absent";
			})
		)
		.not.toBe("none");
}
/**
 * Guarantees the document overflows vertically. Without overflow `clientWidth >= innerWidth` is trivially true,
 * so the scrollbar assertions would pass even with the feature completely broken.
 */
async function forceOverflow(page: Page): Promise<void> {
	await page.evaluate((id) => {
		if (document.getElementById(id)) return;
		const spacer = document.createElement("div");
		spacer.id = id;
		spacer.style.height = "10000px";
		spacer.style.width = "1px";
		document.body.appendChild(spacer);
	}, overflowSpacerId);
	await expect
		.poll(() => page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight), {
			timeout: 10000
		})
		.toBe(true);
}
/**
 * Computed overflow on the root element, the value the fullscreen selectors in the injected style
 * have to flip. Probe evidence on current YouTube with the feature off: this reads visible/visible
 * both windowed and in fullscreen (the gap the GTK overlay scrollbar draws over the fullscreen
 * video, since GTK ignores scrollbar-width and ::-webkit-scrollbar), and entering fullscreen sets
 * document.fullscreenElement to the <html> element itself, so html:fullscreen is the selector that
 * matches here while html:has(:fullscreen) cannot (html is not its own descendant).
 */
async function rootOverflow(page: Page, axis: "overflowX" | "overflowY"): Promise<string> {
	return page.evaluate((axis) => getComputedStyle(document.documentElement)[axis], axis);
}

test.describe("hideScrollBar", () => {
	const assertOn = expectScrollbarHidden;
	const assertOff = expectScrollbarVisible;
	const subject = { assertOff, assertOn, setup: forceOverflow };

	for (const pageType of testPages) {
		test(`scrollbar should be hidden on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await forceOverflow(page);
			await enableFeature(page, "hideScrollBar.enabled");
			await expectScrollbarHidden(page);
		});
		test(`does not hide the scrollbar by default on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});
		test(`persists scrollbar hide after full page reload on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await forceOverflow(page);
			await enableFeature(page, "hideScrollBar.enabled");
			await expectScrollbarHidden(page);
			await reloadPage(page, pageType);
			await forceOverflow(page);
			await expectScrollbarHidden(page);
		});
		test(`re-applies scrollbar hide after disable then re-enable on ${pageType}`, async ({
			page
		}) => {
			await verifyReEnableCycle(page, pageType, "hideScrollBar", subject);
		});
	}

	test(`keeps the scrollbar hidden across SPA navigation on ${watch}`, async ({ page }) => {
		test.skip(
			!hasAuthState() && loginRequiredPages.includes(home),
			`the in-page hop lands on ${home}, which requires login`
		);
		await navigateToPageType(page, watch);
		await forceOverflow(page);
		await enableFeature(page, "hideScrollBar.enabled");
		await expectScrollbarHidden(page);
		// The feature declares no includePages, so the in-page navigation hooks must leave it enabled on both hops.
		await spaNavigateToHome(page);
		await forceOverflow(page);
		await expectScrollbarHidden(page);
		await spaNavigateBack(page, "watch");
		await forceOverflow(page);
		await expectScrollbarHidden(page);
	});

	test(`hides the document scrollbar in fullscreen on ${watch}`, async ({ page }) => {
		// Fixture navigation, the enable reconcile, and toggleFullscreen's foreground retry loop
		// need headroom beyond the 120 s default under full-suite load.
		test.setTimeout(180_000);
		await navigateToPageType(page, watch);
		await enableFeature(page, "hideScrollBar.enabled");
		await expect(page.locator(`#${hideScrollBarStyleId}`)).toBeAttached();
		await toggleFullscreen(page, true);
		// Probe: native computed overflow on html in fullscreen is visible/visible, so a scrollable
		// document keeps its scrollbar and (on GTK) draws it over the fullscreen video. The
		// fullscreen selectors in the injected style are what must flip both axes here, and they
		// match because <html> is itself the fullscreen element (html:fullscreen).
		await expect.poll(() => rootOverflow(page, "overflowX")).toBe("hidden");
		await expect.poll(() => rootOverflow(page, "overflowY")).toBe("hidden");
		// Exiting fullscreen must revert with no fullscreenchange listener: the selectors simply
		// stop matching and the native visible/visible comes back.
		await toggleFullscreen(page, false);
		await expect.poll(() => rootOverflow(page, "overflowX")).not.toBe("hidden");
		await expect.poll(() => rootOverflow(page, "overflowY")).not.toBe("hidden");
	});

	test(`does not force overflow hidden while windowed on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "hideScrollBar.enabled");
		await expect(page.locator(`#${hideScrollBarStyleId}`)).toBeAttached();
		// Scoping: the fullscreen selectors must never match outside fullscreen, where the
		// feature's only job is the scrollbar-width and ::-webkit-scrollbar rules, which leave
		// computed overflow untouched. Forcing hidden here would break normal page scrolling.
		await expect.poll(() => rootOverflow(page, "overflowX")).not.toBe("hidden");
		await expect.poll(() => rootOverflow(page, "overflowY")).not.toBe("hidden");
	});

	test(`keeps native fullscreen overflow with the feature off on ${watch}`, async ({ page }) => {
		test.setTimeout(180_000);
		await navigateToPageType(page, watch);
		// Shipped defaults disable the feature, so no injected style can influence the values below.
		await expect(page.locator(`#${hideScrollBarStyleId}`)).not.toBeAttached();
		await toggleFullscreen(page, true);
		// Probe: native computed overflow on html in fullscreen with the feature off is
		// visible/visible. This is the assertion that fails if the fullscreen rule ever loses its
		// :fullscreen scoping and applies unconditionally.
		await expect.poll(() => rootOverflow(page, "overflowX")).not.toBe("hidden");
		await expect.poll(() => rootOverflow(page, "overflowY")).not.toBe("hidden");
		await toggleFullscreen(page, false);
	});
});
