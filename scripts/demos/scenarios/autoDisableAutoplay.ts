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

/** Parks the real pointer on the autoplay toggle button (the aria-checked gate's element). */
async function parkOnAutoplayToggle(page: Page): Promise<void> {
	const box = await page.locator(".ytp-autonav-toggle-button").boundingBox();
	if (!box) throw new Error("autoplay toggle button has no bounding box");
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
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
		// Park on the toggle and hold, so YouTube's own "Autoplay is on"
		// tooltip text is readable on camera in this state.
		await parkOnAutoplayToggle(page);
		await page.waitForTimeout(2000);

		await showCaption(page, "Enable it and the autoplay toggle goes off");
		await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
		await expect.poll(() => getAutoPlayState(page), { timeout: 10_000 }).toBe(false);
		// Park on the toggle again and hold, so the flipped tooltip text
		// ("Autoplay is off") is readable on camera in the new state.
		await parkOnAutoplayToggle(page);
		await page.waitForTimeout(2400);

		// Stream-end stage: a finishing live stream ignores the toggle and would advance to
		// the next video (#1552), so the guard holds the last frame instead. A real stream
		// ending cannot be recorded on cue, so the ended event a finishing stream delivers
		// is dispatched on the playing video; the gate is the guard's paused hold.
		await showCaption(page, "Streams no longer roll into the next video either");
		await page.evaluate(() => {
			document.querySelector("video.html5-main-video")?.dispatchEvent(new Event("ended"));
		});
		await expect
			.poll(
				() =>
					page.evaluate(
						() =>
							document.querySelector<HTMLVideoElement>("video.html5-main-video")?.paused ?? false
					),
				{ timeout: 10_000 }
			)
			.toBe(true);
		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	siteKey: "automatically-disable-autoplay"
};
