import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/disableDoubleClickFullscreen/index.metadata";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { toggleFullscreen } from "@/src/utils/_tests/fullscreen";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { resolvePageTypes } from "@/src/utils/_tests/utils";
import { expect, test, verifyShippedDefaults } from "@/tests/harness";

const { watch } = pageTypeRecord;
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const VIDEO_SELECTOR = "video.html5-main-video";

/**
 * Positive-control entry: a single double-click can miss engagement when the OS window lost the
 * foreground between bringToFront and YouTube's handler (the same race the fullscreen test utils
 * guard against), so re-double-click up to three times, checking after each. Only used where
 * fullscreen is the wanted outcome; the exit case must double-click exactly once.
 */
async function dblclickUntilFullscreen(page: Page): Promise<void> {
	for (let attempt = 0; attempt < 3; attempt++) {
		await page.bringToFront();
		await page.waitForTimeout(150);
		await dblclickVideoCenter(page);
		try {
			await expect.poll(() => readIsFullscreen(page), { timeout: 3000 }).toBe(true);
			return;
		} catch {
			// Foreground lost or handler missed this attempt; try once more.
		}
	}
	await expect.poll(() => readIsFullscreen(page), { timeout: 10000 }).toBe(true);
}

async function dblclickVideoCenter(page: Page): Promise<void> {
	await page.bringToFront();
	const { x, y } = await videoPoint(page, 0.5);
	await page.mouse.dblclick(x, y);
}

async function readIsFullscreen(page: Page): Promise<boolean> {
	return page.evaluate(
		() =>
			Boolean(document.fullscreenElement) ||
			(document.querySelector("ytd-app")?.hasAttribute("fullscreen") ?? false)
	);
}

async function readPaused(page: Page): Promise<boolean> {
	return page.evaluate(
		(selector) => document.querySelector<HTMLVideoElement>(selector)?.paused ?? true,
		VIDEO_SELECTOR
	);
}

async function videoPoint(page: Page, fractionY: number): Promise<{ x: number; y: number }> {
	const box = await page.locator(VIDEO_SELECTOR).first().boundingBox();
	if (!box) throw new Error("video element has no bounding box");
	return { x: box.x + box.width / 2, y: box.y + box.height * fractionY };
}

test.describe("disableDoubleClickFullscreen", () => {
	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults("disableDoubleClickFullscreen");
	});

	for (const pageType of testPages) {
		test(`double-click does not enter fullscreen when enabled on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "disableDoubleClickFullscreen.enabled");

			await dblclickVideoCenter(page);
			// Negative assertion: give a wrongly-engaged fullscreen time to appear, then check.
			await page.waitForTimeout(2000);
			expect(await readIsFullscreen(page)).toBe(false);

			// Positive control in the same page: once disabled (disposer removed the listener),
			// the same double-click must enter fullscreen again.
			await disableFeature(page, "disableDoubleClickFullscreen.enabled");
			try {
				await dblclickUntilFullscreen(page);
			} finally {
				await toggleFullscreen(page, false).catch(() => undefined);
			}
		});
	}

	test(`double-click enters fullscreen by default on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		try {
			await dblclickUntilFullscreen(page);
		} finally {
			await toggleFullscreen(page, false).catch(() => undefined);
		}
	});

	test(`single click still toggles pause when enabled on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "disableDoubleClickFullscreen.enabled");

		const pausedBefore = await readPaused(page);
		const { x, y } = await videoPoint(page, 0.35);
		await page.mouse.click(x, y);
		await expect.poll(() => readPaused(page), { timeout: 5000 }).toBe(!pausedBefore);
	});

	test(`double-click on the controls is not swallowed when enabled on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "disableDoubleClickFullscreen.enabled");

		// A bubble-phase recorder on document distinguishes "let through" from "swallowed":
		// the feature stops propagation in the capture phase, so a swallowed event never
		// reaches a bubble listener on document, while a passed-through one does.
		await page.evaluate(() => {
			const w = window as unknown as Record<string, unknown>;
			w.__probeDblclicks = 0;
			document.addEventListener("dblclick", () => {
				w.__probeDblclicks = (w.__probeDblclicks as number) + 1;
			});
		});

		// Hover first so the controls chrome (the excluded surface) is rendered under the point.
		const { x, y } = await videoPoint(page, 0.97);
		await page.mouse.move(x, y);
		await page.waitForTimeout(500);
		await page.mouse.dblclick(x, y);
		await page.waitForTimeout(1500);

		const seen = await page.evaluate(
			() => (window as unknown as Record<string, unknown>).__probeDblclicks
		);
		expect(seen).toBeGreaterThanOrEqual(1);
		expect(await readIsFullscreen(page)).toBe(false);
	});

	test(`double-click while already fullscreen still exits when enabled on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "disableDoubleClickFullscreen.enabled");

		try {
			await toggleFullscreen(page, true);
			expect(await readIsFullscreen(page)).toBe(true);

			await dblclickVideoCenter(page);
			await expect.poll(() => readIsFullscreen(page), { timeout: 10000 }).toBe(false);
		} finally {
			await toggleFullscreen(page, false).catch(() => undefined);
		}
	});
});
