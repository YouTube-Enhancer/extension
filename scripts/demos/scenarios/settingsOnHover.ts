import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/** The extension's own settings menu must not be mistaken for YouTube's (AGENTS trap). */
const SETTINGS_MENU = ".ytp-settings-menu:not(#yte-feature-menu)";

/**
 * The spec's visibility nudge: YouTube can leave the player containers
 * hidden in its autohide state right after load, which would keep the
 * settings button out of reach (and off camera).
 */
async function forcePlayerVisible(page: Page): Promise<void> {
	await page.evaluate(() => {
		(["#player-container-outer", "ytd-player", "ytd-player #container"] as const).forEach(
			(selector) => {
				const element = document.querySelector<HTMLElement>(selector);
				if (element) element.style.visibility = "visible";
			}
		);
		document.querySelector("#movie_player")?.classList.remove("ytp-autohide");
	});
}

/**
 * YouTube settings on hover: with the feature on, a
 * real pointer resting on the gear opens YouTube's settings menu without
 * a click — the menu popping open on camera is both the beat and the
 * gate (spec's `.ytp-settings-menu:not(#yte-feature-menu)`).
 */
export const settingsOnHover: DemoScenario = {
	caption: "Open YouTube settings on hover",
	featureId: "openYouTubeSettingsOnHover",
	id: "settingsOnHover",
	pageType: "watch",
	run: async (page) => {
		// Config beat: hover, not click, opens the menu.
		await showCaption(page, "Hovering the gear opens the settings");
		await enableFeature(page, "openYouTubeSettingsOnHover.enabled");
		await forcePlayerVisible(page);
		await page.waitForTimeout(600);

		const settingsButton = page.locator(".ytp-settings-button");
		await expect(settingsButton).toBeVisible({ timeout: 10_000 });
		await page.waitForTimeout(1400);

		// Caption off: the hover target sits on the control bar.
		await hideCaption(page);
		await settingsButton.hover();
		await expect(page.locator(SETTINGS_MENU)).toBeVisible({ timeout: 10_000 });
		// Hold the open menu for the camera (the pointer stays put, so it
		// stays open).
		await showCaption(page, "The menu appears without a click");
		await page.waitForTimeout(2500);
		await hideCaption(page);
	},
	siteKey: "open-you-tube-settings-on-hover"
};
