import { enableFeature } from "@/src/utils/_tests/features";
import { toggleFullscreen } from "@/src/utils/_tests/fullscreen";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter, viewportSize } from "../viewport";

/** The two elements the feature's CSS keys on (the spec's own gates). */
const APP_SELECTOR = "ytd-app";
const COLUMNS_SELECTOR = "#columns.ytd-watch-flexy";

/**
 * Restore fullscreen scrolling: fullscreen with the feature off shows
 * YouTube's own video-only layout, enabling puts the watch layout back
 * (spec's `overflow-y: auto` / `display: flex` assertions), and a wheel
 * over the sidebar scrolls the page inside fullscreen — the visible
 * proof that scrolling works again.
 */
export const restoreFullscreenScrolling: DemoScenario = {
	caption: "Restore fullscreen scrolling",
	featureId: "restoreFullscreenScrolling",
	id: "restoreFullscreenScrolling",
	pageType: "watch",
	run: async (page) => {
		await showCaption(page, "Without the feature, scrolling shows a wall of videos");
		await page.waitForTimeout(800);

		// Before: YouTube's default fullscreen is video only; a wheel scroll
		// DOWN over the player slides up YouTube's recommendations wall. Probed
		// signals (maintainer's DOM + fixture probe): `.ytp-fullscreen-grid`
		// aria-label flips "More videos" (down/hidden) -> "Hide videos"
		// (up/visible) and its stills take the viewport centre, so the gate
		// below needs BOTH the state flip and the hit-test; a layout-only
		// layer cannot pass it. A wheel back UP flips it to "More videos"
		// again (dismiss), so the exit does not capture a half-open wall.
		await toggleFullscreen(page, true);
		await page.waitForTimeout(1200);
		await moveToViewportCenter(page);
		await showActionOverlay(page, "Scroll ↓");
		for (let i = 0; i < 8; i++) {
			await page.mouse.wheel(0, 150);
			await page.waitForTimeout(250);
		}
		// Gate: the wall must be up AND painted over the centre.
		await expect
			.poll(
				() =>
					page.evaluate(() => {
						const grid = document.querySelector(".ytp-fullscreen-grid");
						if (!grid) return false;
						const centre = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
						return (
							grid.getAttribute("aria-label") === "Hide videos" &&
							!!centre &&
							!!centre.closest(".ytp-fullscreen-grid")
						);
					}),
				{ timeout: 5_000 }
			)
			.toBe(true);
		await hideActionOverlay(page);

		// Dismiss with an upward roll (the same 8 that flips it back in the
		// probe), so the wall is down before the layout beats begin.
		for (let i = 0; i < 8; i++) {
			await page.mouse.wheel(0, -150);
			await page.waitForTimeout(250);
		}
		await expect
			.poll(
				() =>
					page.evaluate(
						() =>
							document.querySelector(".ytp-fullscreen-grid")?.getAttribute("aria-label") ===
							"More videos"
					),
				{ timeout: 5_000 }
			)
			.toBe(true);
		await page.waitForTimeout(400);
		await toggleFullscreen(page, false);

		await showCaption(page, "Turn it on and the watch layout comes back");
		await enableFeature(page, "restoreFullscreenScrolling.enabled");
		// The product waits for the watch root before adding the classes.
		await expect(page.locator(APP_SELECTOR)).toHaveClass(
			/yte-ytd-app-restore-fullscreen-scrolling/,
			{ timeout: 15_000 }
		);
		// The class lands on the watch root; #columns only inherits it as
		// a scope class (the first cut asserted it on #columns and failed).
		await expect(page.locator("ytd-watch-flexy")).toHaveClass(
			/yte-ytd-watch-flexy-restore-fullscreen-scrolling/,
			{ timeout: 15_000 }
		);

		// Dwell so the enable narration can be read before the next beat.
		await page.waitForTimeout(2000);

		// After: same fullscreen, but the watch layout is back.
		await showCaption(page, "Fullscreen shows the watch layout now");
		await toggleFullscreen(page, true);
		await expect(page.locator(APP_SELECTOR)).toHaveCSS("overflow-y", "auto");
		await expect(page.locator(COLUMNS_SELECTOR)).toHaveCSS("display", "flex");

		// Dwell on the restored layout so the narration can be read.
		await page.waitForTimeout(2000);

		// Wheel over the sidebar: the page scrolls inside fullscreen.
		await showActionOverlay(page, "Scroll ↓");
		await showCaption(page, "The wheel scrolls the page inside fullscreen");
		// The sidebar is flush right at any record size (its width does not
		// scale with the frame), so park the pointer 130 px in from the right
		// edge: the authored 1150 on the 1280-wide canvas.
		const { height, width } = viewportSize(page);
		await page.mouse.move(width - 130, height / 2, { steps: 8 });
		await page.mouse.wheel(0, 500);
		await page.waitForTimeout(300);
		await page.mouse.wheel(0, 500);
		await expect
			.poll(
				() =>
					page.evaluate(() => {
						const app = document.querySelector<HTMLElement>("ytd-app");
						return app ? app.scrollTop : 0;
					}),
				{ timeout: 5_000 }
			)
			.toBeGreaterThan(0);
		await hideActionOverlay(page);

		await page.waitForTimeout(2000);
		// Caption off before leaving fullscreen.
		await hideCaption(page);
		await toggleFullscreen(page, false);
	},
	siteKey: "restore-fullscreen-scrolling"
};
