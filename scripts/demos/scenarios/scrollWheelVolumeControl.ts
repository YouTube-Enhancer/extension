import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { dispatchWheelNotches, getCurrentVolume } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

async function readCurrentVolume(
	page: Parameters<typeof dispatchWheelNotches>[0]
): Promise<number> {
	const volume = await getCurrentVolume(page, "watch");
	if (typeof volume !== "number") throw new Error("player reported no volume");
	return volume;
}

/** Current player volume, or null when there is no video element to read. */
async function readVolume(page: Page): Promise<null | number> {
	return await page.evaluate(() => {
		const video =
			document.querySelector<HTMLVideoElement>("#movie_player video") ??
			document.querySelector<HTMLVideoElement>("video");
		return video ? video.volume : null;
	});
}

/** The player's current volume (0-100). */
function readVolumePercent(page: Page): Promise<number> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("#movie_player video");
		return video ? Math.round(video.volume * 100) : -1;
	});
}

/**
 * Pilot scenario: scroll-wheel volume control on a watch
 * page, audio on — the demo where sound matters. The tap-based recording
 * follows `video.volume` through the gain stage, so the audience both sees
 * the OSD move and hears the level change.
 *
 * Down first, then up: at YouTube's usual starting volume an up-first scroll
 * would be clamped at 100 % and the first beats would show nothing.
 */
export const scrollWheelVolumeControl: FeatureDemo<"scrollWheelVolumeControl"> = {
	base: {
		audio: true,
		caption: "Scroll wheel volume control",
		id: "wheelVolumePlain",
		pageType: "watch",
		run: async (page) => {
			const before = await readVolume(page);
			if (before === null) throw new Error("no <video> element to scroll over");
			// Config beat: plain scrolling, no modifier needed here.
			await showCaption(page, "The wheel over the player adjusts the volume");

			// Human-style approach: hover the player before anything happens, so
			// the recording opens on a pointer resting over the video, not a
			// cursor that teleports onto it mid-frame.
			const player = await page.locator("#movie_player").boundingBox();
			if (!player) throw new Error("player has no bounding box");
			await page.mouse.move(player.x + player.width * 0.5, player.y + player.height * 0.55, {
				steps: 12
			});
			await page.waitForTimeout(800);

			await enableFeature(page, "scrollWheelVolumeControl.enabled");
			await page.waitForTimeout(700);

			// Three ticks down: the sanity gate fires here, at the midpoint. The
			// demo deliberately returns to where it started (net-zero change), so
			// asserting on the FINAL volume could never pass — and YouTube's
			// loudness factor means getVolume() (100) and video.volume (0.8933…)
			// never agree anyway; only the element's own movement proves it.
			await showActionOverlay(page, "Scroll ↓");
			for (let i = 0; i < 3; i++) {
				await page.mouse.wheel(0, 160);
				await page.waitForTimeout(650);
			}
			await expect.poll(() => readVolume(page), { timeout: 5_000 }).toBeLessThan(before);

			// Three ticks back up: the OSD pulses in both directions and the
			// recording ends exactly where it began.
			await showActionOverlay(page, "Scroll ↑");
			for (let i = 0; i < 3; i++) {
				await page.mouse.wheel(0, -160);
				await page.waitForTimeout(650);
			}
			await hideActionOverlay(page);
			// Trailing beat: let the last OSD fade before the video ends.
			await showCaption(page, "Back to the starting volume");
			await page.waitForTimeout(2000);
			await hideCaption(page);
		},
		siteKey: "scroll-wheel-volume-control"
	},
	featureId: "scrollWheelVolumeControl",
	settings: {
		/**
		 * Scroll wheel volume while holding the modifier key: with `holdModifierKey` on and ctrl as the modifier, a
		 * plain wheel notch must do nothing (gate: volume held) and the same
		 * notch with Ctrl held raises it (gate: volume up) — the slider popup is
		 * the visible half. Wheel events are dispatched the way the shared
		 * helper does it (real wheel input gets swallowed by YouTube's own
		 * handlers on the player).
		 */
		"scrollWheelVolumeControl.holdModifierKey": {
			audio: true,
			caption: "Scroll wheel volume while holding the modifier key",
			id: "wheelHoldModifier",
			pageType: "watch",
			run: async (page) => {
				await enableFeature(page, "scrollWheelVolumeControl.enabled");
				await enableFeature(page, "scrollWheelVolumeControl.holdModifierKey");
				await setOption(page, "scrollWheelVolumeControl.modifierKey", "ctrlKey");
				// Config beat: this clip is about the gate, not the gesture.
				await showCaption(page, "With the modifier on, each notch needs Ctrl");
				await page.waitForTimeout(1100);

				// Start below the ceiling with the working modifier (also proving
				// the ctrl path), so the later "up" notches have room to move —
				// the fixture starts pinned at volume100. One notch per dispatch
				// with real cadence: the shared helper fires its notches in one
				// burst and the feature only registers the first (probed).
				// Label this opening change: with no badge on camera an audience
				// reads it as a plain scroll moving the volume.
				await showActionOverlay(page, "Ctrl + Scroll ↓");
				for (let i = 0; i < 4; i++) {
					await dispatchWheelNotches(page, "watch", "down", 1, { ctrlKey: true });
					await page.waitForTimeout(400);
				}
				const before = await readCurrentVolume(page);
				if (before >= 100) throw new Error("ctrl wheel did not lower the volume from the ceiling");
				// Let the held phase's OSD pulse fade before the plain half, so no
				// lingering indicator reads as the plain notches doing work.
				await showCaption(page, "Without Ctrl, the volume stays put");
				await page.waitForTimeout(1500);
				await showActionOverlay(page, "Scroll ↑");
				for (let i = 0; i < 2; i++) {
					await dispatchWheelNotches(page, "watch", "up", 1);
					await page.waitForTimeout(400);
				}
				// Half one: the wrong modifier does nothing.
				await expect.poll(() => readCurrentVolume(page), { timeout: 3_000 }).toBe(before);
				// Hold the badge so the "nothing happens" half reads on camera.
				await page.waitForTimeout(900);
				await hideActionOverlay(page);
				await hideCaption(page);

				// Half two: Ctrl held moves the volume (audible) — end on the
				// volume area so YouTube's slider popup shows the new level.
				await showActionOverlay(page, "Ctrl + Scroll ↑");
				for (let i = 0; i < 3; i++) {
					await dispatchWheelNotches(page, "watch", "up", 1, { ctrlKey: true });
					await page.waitForTimeout(400);
				}
				await expect
					.poll(() => readCurrentVolume(page), { timeout: 5_000 })
					.toBeGreaterThan(before);
				await hideActionOverlay(page);
				const player = page.locator("#movie_player");
				const box = await player.boundingBox();
				if (box) {
					await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40, { steps: 6 });
					await page.waitForTimeout(300);
					await page.locator(".ytp-volume-area").hover({ force: true });
					await page.mouse.move(box.x + box.width / 2 - 30, box.y + box.height - 40, {
						steps: 4
					});
					await page.locator(".ytp-volume-area").hover({ force: true });
				}
				await expect(page.locator(".ytp-volume-slider")).toBeVisible({ timeout: 5_000 });
				await showCaption(page, "The slider shows the raised level");
				await page.waitForTimeout(3000);
				await hideCaption(page);
			},
			siteKey: "when-holding-volume-modifier-key"
		},
		/**
		 * Scroll wheel volume while holding the right button: with `holdRightClick` on, a plain notch does nothing
		 * (gate: volume held) and a notch delivered with `buttons: 2` — what a
		 * held right button reports — raises it (gate: volume up). The button
		 * state is carried on the dispatched event itself (the spec's
		 * `event.buttons === 2` condition), so no real right-press is needed and
		 * no context menu can open.
		 */
		"scrollWheelVolumeControl.holdRightClick": {
			audio: true,
			caption: "Scroll wheel volume while holding the right button",
			id: "wheelHoldRightClick",
			pageType: "watch",
			run: async (page) => {
				await enableFeature(page, "scrollWheelVolumeControl.enabled");
				await enableFeature(page, "scrollWheelVolumeControl.holdRightClick");
				// Config beat: this clip is about the gate, not the gesture.
				await showCaption(page, "Scroll the wheel while holding the right button");
				await page.waitForTimeout(1100);

				// Start below the ceiling with the working button state (also
				// proving that path), so the later "up" notches have room — the
				// fixture starts pinned at volume100. One notch per dispatch with
				// real cadence: the shared helper fires its notches in one burst
				// and the feature only registers the first (probed).
				// Label this opening change: with no badge on camera an audience
				// reads it as a plain scroll moving the volume.
				await showActionOverlay(page, "Scroll ↓ + right button");
				for (let i = 0; i < 4; i++) {
					await dispatchWheelNotches(page, "watch", "down", 1, { buttons: 2 });
					await page.waitForTimeout(400);
				}
				const before = await readCurrentVolume(page);
				if (before >= 100)
					throw new Error("right-held wheel did not lower the volume from the ceiling");
				// Let the held phase's OSD pulse fade before the plain half, so no
				// lingering indicator reads as the plain notches doing work.
				await showCaption(page, "Let go of the button and the volume stays put");
				await page.waitForTimeout(1500);
				await showActionOverlay(page, "Scroll ↑");
				for (let i = 0; i < 2; i++) {
					await dispatchWheelNotches(page, "watch", "up", 1);
					await page.waitForTimeout(400);
				}
				// Half one: no button held does nothing.
				await expect.poll(() => readCurrentVolume(page), { timeout: 3_000 }).toBe(before);
				// Hold the badge so the "nothing happens" half reads on camera.
				await page.waitForTimeout(900);
				await hideActionOverlay(page);
				await hideCaption(page);

				// Half two: right button held (buttons: 2) moves the volume — end
				// on the volume area so YouTube's slider popup shows the level.
				await showActionOverlay(page, "Scroll ↑ + right button");
				for (let i = 0; i < 3; i++) {
					await dispatchWheelNotches(page, "watch", "up", 1, { buttons: 2 });
					await page.waitForTimeout(400);
				}
				await expect
					.poll(() => readCurrentVolume(page), { timeout: 5_000 })
					.toBeGreaterThan(before);
				await hideActionOverlay(page);
				const player = page.locator("#movie_player");
				const box = await player.boundingBox();
				if (box) {
					await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40, {
						steps: 6
					});
					await page.waitForTimeout(300);
					await page.locator(".ytp-volume-area").hover({ force: true });
					await page.mouse.move(box.x + box.width / 2 - 30, box.y + box.height - 40, {
						steps: 4
					});
					await page.locator(".ytp-volume-area").hover({ force: true });
				}
				await expect(page.locator(".ytp-volume-slider")).toBeVisible({ timeout: 5_000 });
				await showCaption(page, "The slider shows the raised level");
				await page.waitForTimeout(3000);
				await hideCaption(page);
			},
			siteKey: "when-holding-right-click"
		},
		/**
		 * Volume change per scroll: with the step configured to20 (the default
		 * is5), a single wheel notch over the player must move the level by
		 * exactly that much — the OSD pulse plus the exact delta proves the
		 * setting drives the stepper (the base demo only showed direction).
		 */
		"scrollWheelVolumeControl.steps": {
			caption: "Scroll volume step",
			id: "volumeScrollStep",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "scrollWheelVolumeControl.steps", 20);
				await enableFeature(page, "scrollWheelVolumeControl.enabled");
				// Config beat: the step size is the whole point of this clip.
				await showCaption(page, "Each scroll moves 20, up from 5");

				const before = await readVolumePercent(page);
				if (before < 0) throw new Error("player reported no volume");
				await page.waitForTimeout(2000);

				// Direction with headroom: up only when there is room under
				// the100 ceiling (a start above79 would clamp and make an
				// up-gate impossible), otherwise one notch down. One notch
				// (100 px normalized), no modifier — the plain volume path.
				const up = before <= 79;
				await moveToViewportCenter(page, 6);
				await page.mouse.wheel(0, up ? -100 : 100);
				await expect(page.locator("canvas#yte-osd")).toBeVisible({ timeout: 5_000 });
				// Any movement first (the OSD proved the wheel was consumed),
				// then the exact step, with the numbers in the failure.
				await expect.poll(() => readVolumePercent(page), { timeout: 5_000 }).not.toBe(before);
				const after = await readVolumePercent(page);
				// YouTube's volume pipeline rounds (89 -> 71 for a -20 step,
				// probed), so accept16+ — still far above the default step
				// of5, which is what the gate must rule out.
				const ok = up ? after >= before + 16 : after <= before - 16;
				if (!ok) {
					throw new Error(
						`one notch moved volume ${before} -> ${after} (expected ~20 ${up ? "up" : "down"})`
					);
				}

				await showCaption(page, "One notch moved the level by about 20");
				await page.waitForTimeout(4000);
				await hideCaption(page);
			},
			siteKey: "volume-change-per-scroll"
		}
	}
};
