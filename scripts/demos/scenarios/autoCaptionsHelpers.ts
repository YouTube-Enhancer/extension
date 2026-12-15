/**
 * Shared helpers for the auto-captions demo scenarios
 * (autoDisableCaptions, autoEnableCaptions). Not a feature: this module
 * exports no scenario.
 */
import type { Page } from "@playwright/test";

import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { waitForCaptionsAvailable } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

/**
 * Keeps the control bar on camera: YouTube fades the chrome out for a
 * pointer resting mid-video and only holds it up while the pointer sits
 * in the bottom strip (probed: center = opacity 0, bottom = opacity 1).
 */
export async function showControls(page: Page): Promise<void> {
	const box = await page.locator("#movie_player").boundingBox();
	if (!box) return;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40, { steps: 8 });
}

/**
 * Stage the captions fixture the way `navigateToCaptionedPage` does,
 * minus its `test.skip` (a demo fails by name instead of skipping: no
 * test context exists here), and land mid-video where cues actually have
 * text — at the open the frame shows nothing either way and the state
 * change would be invisible on camera.
 */
export async function stageCaptioned(page: Page): Promise<void> {
	await navigateToPageType(page, "watch", ["captions"]);
	if (!(await waitForCaptionsAvailable(page))) {
		throw new Error("this video offers no captions");
	}
	// duration is 0 until the player has it; seeking on a zero duration
	// silently no-ops and the whole clip stays in the instrumental open.
	await expect
		.poll(
			() => page.evaluate(() => document.querySelector<HTMLVideoElement>("video")?.duration ?? 0),
			{
				timeout: 8_000
			}
		)
		.toBeGreaterThan(0);
	await page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("video");
		if (!video) return;
		video.currentTime = Math.max(8, video.duration * 0.3);
	});
	await page.waitForTimeout(500);
}
