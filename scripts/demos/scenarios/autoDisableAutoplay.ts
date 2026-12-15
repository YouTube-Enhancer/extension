import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { reloadPage } from "@/src/utils/_tests/navigation";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/** The autoplay toggle's state, read the way the spec reads it. */
async function getAutoPlayState(page: Page): Promise<boolean> {
	const toggle = page.locator(".ytp-autonav-toggle-button");
	await expect(toggle).toHaveAttribute("aria-checked", /^(true|false)$/);
	return (await toggle.getAttribute("aria-checked")) === "true";
}

/**
 * Automatically disable autoplay: the toggle starts ON
 * (set with a real click so the account preference matches what the eye
 * sees), the feature flips it OFF. Gate = `.ytp-autonav-toggle-button`
 * aria-checked, the spec's read.
 */
export const autoDisableAutoplay: DemoScenario = {
	caption: "Automatically disable autoplay",
	featureId: "automaticallyDisableAutoPlay",
	id: "autoDisableAutoplay",
	pageType: "watch",
	requirements: ["autoPlay"],
	run: async (page) => {
		await ensurePlayerControlsVisible(page, "watch");
		const toggle = page.locator(".ytp-autonav-toggle");
		await expect(toggle).toBeAttached({ timeout: 10_000 });
		// The control bar sometimes folds the toggle away on load; a fresh
		// load usually unfolds it (the spec's probe-backed path: one
		// reload, then a controls nudge, then fail by name).
		if (!(await toggle.isVisible())) {
			await reloadPage(page, "watch");
			await expect(toggle).toBeAttached({ timeout: 10_000 });
			await ensurePlayerControlsVisible(page, "watch");
			await expect.poll(() => toggle.isVisible(), { intervals: [500], timeout: 8_000 }).toBe(true);
		}
		if (!(await getAutoPlayState(page))) {
			await toggle.click();
			await expect.poll(() => getAutoPlayState(page), { timeout: 10_000 }).toBe(true);
		}
		await showCaption(page, "Autoplay is on to begin with");
		await page.waitForTimeout(2000);

		await showCaption(page, "Enable it and the autoplay toggle goes off");
		await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
		await expect.poll(() => getAutoPlayState(page), { timeout: 10_000 }).toBe(false);
		await page.waitForTimeout(2400);
		await hideCaption(page);
	},
	siteKey: "automatically-disable-autoplay"
};
