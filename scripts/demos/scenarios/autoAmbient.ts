import type { Page } from "@playwright/test";

import { ambientModeMenuItemSelector } from "@/src/utils/_tests/ambient";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { settingsPanelMenuSelector } from "@/src/utils/dom/selectors";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * One attempt at driving ambient mode through the player settings menu,
 * the same control the feature toggles (spec copy of the
 * automaticallyDisableAmbientMode spec's applyAmbientState). Resolves to
 * whether ambient mode now matches `desired`.
 */
async function applyAmbientState(page: Page, desired: boolean): Promise<boolean> {
	return page.evaluate(
		([menuSelector, itemSelector, desiredState]) => {
			// tsx keepNames wraps `const isAmbientActive = …` in a page-side
			// __name; the identity shim keeps it resolvable (capabilities.ts pattern).
			(window as unknown as { __name?: (fn: unknown) => unknown }).__name ??= (fn) => fn;
			const isAmbientActive = () => {
				const container =
					document.querySelector("ytd-watch-flexy") ?? document.querySelector("ytd-watch-grid");
				return container?.hasAttribute("cinematics-active") ?? false;
			};
			if (isAmbientActive() === desiredState) return true;
			const settingsButton = document.querySelector<HTMLButtonElement>(
				"button.ytp-settings-button"
			);
			const settingsMenu = document.querySelector<HTMLDivElement>(menuSelector);
			if (!settingsButton || !settingsMenu) return false;
			const settingsPanelMenu = settingsMenu.querySelector<HTMLDivElement>("div.ytp-panel-menu");
			if (!settingsPanelMenu?.hasChildNodes()) {
				// The panel is filled in lazily; opening and closing it once populates the menu items.
				settingsMenu.classList.add("hidden");
				settingsButton.click();
				settingsButton.click();
				return false;
			}
			const ambientModeMenuItem = document.querySelector<HTMLElement>(itemSelector);
			if (!ambientModeMenuItem) {
				settingsMenu.classList.remove("hidden");
				return false;
			}
			ambientModeMenuItem.click();
			settingsMenu.classList.remove("hidden");
			return isAmbientActive() === desiredState;
		},
		[settingsPanelMenuSelector, ambientModeMenuItemSelector, desired] as const
	);
}

/**
 * Freezes the playing video on its mid frame, so the enable below clears
 * the glow from the *identical* frame instead of a moving picture (the
 * previous cut compared two different frames seconds apart).
 */
async function freezeMidFrame(page: Page): Promise<void> {
	await expect
		.poll(
			async () =>
				page.evaluate(() => {
					const video = document.querySelector<HTMLVideoElement>("#movie_player video");
					return video && Number.isFinite(video.duration) ? video.duration : 0;
				}),
			{ timeout: 15_000 }
		)
		.toBeGreaterThan(3);
	const duration = await page.evaluate(
		() => document.querySelector<HTMLVideoElement>("#movie_player video")?.duration ?? 0
	);
	await page.evaluate((target) => {
		const video = document.querySelector<HTMLVideoElement>("#movie_player video");
		if (!video) return;
		video.pause();
		video.currentTime = target;
	}, duration * 0.5);
	await expect
		.poll(
			async () =>
				page.evaluate(
					() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
				),
			{ timeout: 5_000 }
		)
		.toBe(true);
}

/** Ambient mode's state: the cinematics attribute the spec reads. */
async function getAmbientState(page: Page): Promise<boolean | null> {
	return page.evaluate(() => {
		const flexy = document.querySelector("ytd-watch-flexy");
		if (flexy) return flexy.hasAttribute("cinematics-active");
		const grid = document.querySelector("ytd-watch-grid");
		if (grid) return grid.hasAttribute("cinematics-active");
		return null;
	});
}

/**
 * Opacity of the glow canvas — the SECOND of `#cinematics`' two
 * canvases (the first sits at opacity1 regardless; the second is the
 * one that fades when ambient toggles: probed0.56 on, →0 off). This is
 * the layer's engaged state, the non-vacuity the attribute alone could
 * not give.
 */
async function glowOpacity(page: Page): Promise<number> {
	return page.evaluate(() => {
		const canvases = document.querySelectorAll("#cinematics canvas");
		const glow = canvases.item(canvases.length - 1);
		return glow ? Number.parseFloat(getComputedStyle(glow).opacity) : -1;
	});
}

/**
 * Automatically disable ambient mode: ambient mode only exists in the
 * dark theme, and the driver now stages every capture dark (the PREF f6
 * bit is flipped before the first navigation), so the glow must be ON at
 * the pre-gate — it fails by name if the fixture did not start
 * cinematics — and the feature's job is clearing `cinematics-active`.
 *
 * The ambient SETTING is turned on in `setup` (maintainer direction):
 * it is a persisted player setting, so the fresh load the driver
 * performs after setup comes up glowing, and the clip's pre-state is
 * guaranteed rather than hoped for.
 */
export const autoAmbient: DemoScenario = {
	caption: "Automatically disable ambient mode",
	featureId: "automaticallyDisableAmbientMode",
	id: "autoAmbient",
	pageType: "watch",
	requirements: ["ambientMode"],
	run: async (page) => {
		// Freeze first: the glow must be read (and held) on the exact frame the
		// disable below clears it from, or the before/after compare different frames.
		await freezeMidFrame(page);
		// Non-vacuity the attribute alone could not give (the earlier
		// finding was challenged): the glow LAYER itself must be engaged —
		// the fade canvas above0.3 opacity — and held on camera for a
		// beat, so the disable has something visible to remove.
		await expect.poll(() => glowOpacity(page), { timeout: 20_000 }).toBeGreaterThan(0.3);
		await expect.poll(() => getAmbientState(page), { timeout: 8_000 }).toBe(true);
		await showCaption(page, "Ambient glow is washing over the dark theme");
		await page.waitForTimeout(3000);

		await showCaption(page, "Switch it on and the glow clears");
		await enableFeature(page, "automaticallyDisableAmbientMode.enabled");
		await expect.poll(() => getAmbientState(page), { timeout: 10_000 }).toBe(false);
		await expect.poll(() => glowOpacity(page), { timeout: 10_000 }).toBeLessThan(0.05);
		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	setup: async (page) => {
		await navigateToPageType(page, "watch", ["ambientMode"]);
		// Drive the setting on through the settings menu (the spec's
		// control) until the shell really reports cinematics; the poll
		// also no-ops when the fixture already has it on.
		await expect
			.poll(() => applyAmbientState(page, true), { intervals: [500], timeout: 20_000 })
			.toBe(true);
	},
	siteKey: "automatically-disable-ambient-mode"
};
