import type { Page } from "@playwright/test";

import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { toggleFullscreen } from "@/src/utils/_tests/fullscreen";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

const VIDEO_SELECTOR = "video.html5-main-video";

/**
 * Positive-control entry from the spec: a single double-click can miss when the OS window lost
 * the foreground between bringToFront and YouTube's handler, so retry up to three times.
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

/** Whether the player is fullscreen by either signal (the spec's reads). */
async function readIsFullscreen(page: Page): Promise<boolean> {
	return page.evaluate(
		() =>
			Boolean(document.fullscreenElement) ||
			(document.querySelector("ytd-app")?.hasAttribute("fullscreen") ?? false)
	);
}

/** The video element's paused flag (spec's read). */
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

/**
 * Disable double-click fullscreen, told stock-first: YouTube toggles fullscreen on the
 * `dblclick` event itself (probe: document-capture swallowing blocked entry, swallowing
 * click/mousedown with detail 2 did not; `fullscreenchange` flipped ~65 ms later, then
 * `ytd-app[fullscreen]`). Stock double-click enters fullscreen on camera; with the feature
 * on the same gesture stays windowed, and a single click still pauses.
 */
export const disableDoubleClickFullscreen: DemoScenario = {
	caption: "Disable double-click fullscreen",
	featureId: "disableDoubleClickFullscreen",
	id: "disableDoubleClickFullscreen",
	pageType: "watch",
	run: async (page) => {
		// Beat 1 (stock): double-click enters real fullscreen.
		await disableFeature(page, "disableDoubleClickFullscreen.enabled");
		await showCaption(page, "Double-clicking the player enters fullscreen");
		await dblclickUntilFullscreen(page);
		await hideCaption(page);

		await toggleFullscreen(page, false);
		await expect.poll(() => readIsFullscreen(page), { timeout: 10000 }).toBe(false);

		// Beat 2 (feature on): the same gesture stays in the window.
		await enableFeature(page, "disableDoubleClickFullscreen.enabled");
		await showCaption(page, "With the feature on, double-clicking stays put");
		await dblclickVideoCenter(page);
		// Negative gate: give a wrongly-engaged fullscreen time to appear, then check.
		await page.waitForTimeout(2000);
		expect(await readIsFullscreen(page), "double-click must not enter fullscreen").toBe(false);

		// Trailing proof: single-click pause still works.
		const pausedBefore = await readPaused(page);
		const { x, y } = await videoPoint(page, 0.35);
		await page.mouse.click(x, y);
		await expect.poll(() => readPaused(page), { timeout: 5000 }).toBe(!pausedBefore);
		await page.waitForTimeout(1500);
		await hideCaption(page);
	},
	siteKey: "disable-double-click-fullscreen"
};
