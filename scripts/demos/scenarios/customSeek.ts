import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { freezeAndGetTime } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { hideCaption, showCaption } from "../captions";

const JUMP_BY = 10;

/**
 * Custom seek duration: with the jump configured, one
 * ArrowRight press moves the playhead by exactly that many seconds.
 * The video is paused first (the spec's `freezeAndGetTime`), so the gate
 * is an exact `currentTime` delta rather than a race against playback,
 * and the time readout jumping on camera is the visible beat.
 */
export const customSeek: DemoScenario = {
	caption: "Custom seek duration",
	featureId: "customSeekDuration",
	id: "customSeek",
	pageType: "watch",
	run: async (page) => {
		await setOption(page, "customSeekDuration.jumpBy", JUMP_BY);
		await enableFeature(page, "customSeekDuration.enabled");

		const start = await freezeAndGetTime(page, "watch");
		if (start === null || start <= 0) throw new Error("player never settled a video time");
		// Wake the chrome on camera before the press: park the pointer in the
		// player's bottom strip so the time readout is awake for the jump.
		const playerBox = await page.locator("#movie_player").boundingBox();
		if (!playerBox) throw new Error("player has no bounding box");
		await page.mouse.move(playerBox.x + playerBox.width / 2, playerBox.y + playerBox.height - 24, {
			steps: 8
		});
		// Control gate: the readout really is on camera before we press.
		await expect(page.locator(".ytp-time-current")).toBeVisible({ timeout: 5_000 });
		// Narrate the configured jump; the caption rides through the press.
		await showCaption(page, "The right arrow seeks 10 seconds");
		await page.waitForTimeout(2200);

		// The key press is invisible on camera: flash it (maintainer
		// direction — keystroke overlays for the audience).
		await showActionOverlay(page, "→ ArrowRight");
		await page.keyboard.press("ArrowRight");
		const target = start + JUMP_BY;
		// Exact delta: a missing feature would leave YouTube's own default
		// (5 s) far outside this window.
		await expect
			.poll(
				() =>
					page.evaluate((expected) => {
						const video = document.querySelector<HTMLVideoElement>("video");
						return video ? Math.abs(video.currentTime - expected) < 0.75 : false;
					}, target),
				{ timeout: 8_000 }
			)
			.toBe(true);
		await hideActionOverlay(page);
		// Swap to the result for the hold beat.
		await showCaption(page, "Playhead lands 10 seconds ahead");
		// The readout sits at the new position; hold the beat.
		await page.waitForTimeout(2800);
		await hideCaption(page);
	},
	siteKey: "custom-seek-duration"
};
