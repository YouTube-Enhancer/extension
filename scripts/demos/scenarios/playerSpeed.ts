import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { getCurrentSpeed } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";
import { parkPointerAtLeftEdge } from "../viewport";

/** Current playback rate of the main video. */
function readRate(page: Page): Promise<number> {
	return page.evaluate(() => {
		const video = document.querySelector<HTMLVideoElement>("video.html5-main-video");
		return video ? video.playbackRate : -1;
	});
}

export const playerSpeed: FeatureDemo<"playerSpeed"> = {
	/**
	 * Forced playback speed: the rate locks to the
	 * configured value on enable — gate is the player's own reported speed,
	 * and the doubling pitch is audible proof (the encoder's loudnorm keeps the
	 * level moderate).
	 */
	base: {
		audio: true,
		caption: "Forced playback speed",
		id: "forcedPlaybackSpeed",
		pageType: "watch",
		run: async (page) => {
			await showCaption(page, "The speed is set to 2x for this video");
			await parkPointerAtLeftEdge(page);
			await page.waitForTimeout(2000);

			await setOption(page, "playerSpeed.speed", 2);
			await enableFeature(page, "playerSpeed.enabled");
			await showCaption(page, "Playback runs at 2x from here on");

			await expect.poll(() => getCurrentSpeed(page, "watch"), { timeout: 15_000 }).toBe(2);

			// Trailing beat: the gate resolves fast, so pad past the 4 s floor —
			// the doubled pitch is audible for this whole window.
			await page.waitForTimeout(3400);
			await hideCaption(page);
		},
		siteKey: "forced-playback-speed"
	},
	featureId: "playerSpeed",
	settings: {
		/**
		 * Per-channel playback speed: a channel entry in `channelSpeeds`
		 * overrides the global speed for that channel's videos — the rate jumps
		 * to the channel value on enable, then falls back to the global speed
		 * the moment the entry stops matching (the control half, straight from
		 * the spec). The visible beat is the playback rate itself changing
		 * under the player.
		 */
		"playerSpeed.channelSpeeds": {
			audio: true,
			caption: "Per-channel playback speed",
			id: "perChannelSpeed",
			pageType: "watch",
			run: async (page) => {
				// The loaded video's own channel id (spec's readCurrentChannelId).
				const channelId = await page.evaluate(() => {
					const player = document.querySelector<
						HTMLDivElement & { getPlayerResponse?: () => { videoDetails?: { channelId?: string } } }
					>("div#movie_player");
					return player?.getPlayerResponse?.().videoDetails?.channelId ?? null;
				});
				if (!channelId) throw new Error("player never exposed a channel id");

				await showCaption(page, "The channel entry forces 1.5x here");
				await setOption(page, "playerSpeed.speed", 1);
				await setOption(page, "playerSpeed.channelSpeeds", `${channelId}:1.5`);
				await enableFeature(page, "playerSpeed.enabled");

				// The channel's rate wins.
				await expect.poll(() => readRate(page), { timeout: 10_000 }).toBeCloseTo(1.5, 2);
				await page.waitForTimeout(2000);

				// Control: a non-matching entry falls back to the global speed.
				await showCaption(page, "Once the entry stops matching, it drops back to 1x");
				await setOption(page, "playerSpeed.channelSpeeds", "UCxxxxxxxxxxxxxxxxxxxxxx:1.5");
				await expect.poll(() => readRate(page), { timeout: 10_000 }).toBeCloseTo(1, 2);

				await page.waitForTimeout(4000);
				await hideCaption(page);
			},
			siteKey: "per-channel-playback-speed"
		},
		/**
		 * Per-kind playback speed: on a real Music-category video (the
		 * `musicCategory` fixture, probed category "Music" on dQw4w9WgXcQ) a
		 * music speed of 1x overrides the 2x default the moment the feature
		 * enables; clearing the override (the 0 sentinel) puts the default
		 * back. The rate gate is the player's own reported speed.
		 */
		"playerSpeed.musicSpeed": {
			audio: true,
			caption: "Music videos get their own speed",
			id: "musicSpeedOverride",
			pageType: "watch",
			requirements: ["musicCategory"],
			run: async (page) => {
				await showCaption(page, "This is a music video, so the music speed applies");
				await setOption(page, "playerSpeed.speed", 2);
				await setOption(page, "playerSpeed.musicSpeed", 1);
				await enableFeature(page, "playerSpeed.enabled");

				// The music override wins over the 2x default on this video.
				await expect.poll(() => readRate(page), { timeout: 10_000 }).toBeCloseTo(1, 2);
				await page.waitForTimeout(2200);

				// Control: clearing the override (0 = off) restores the default 2x.
				await showCaption(page, "Clear the music speed and the default 2x returns");
				await setOption(page, "playerSpeed.musicSpeed", 0);
				await expect.poll(() => readRate(page), { timeout: 10_000 }).toBeCloseTo(2, 2);

				await page.waitForTimeout(3200);
				await hideCaption(page);
			},
			siteKey: "music-playback-speed"
		},
		/**
		 * Player speed setting: the configured rate (0.5 — half speed) lands
		 * on the player the moment the feature enables — the crawl on camera
		 * plus the exact `playbackRate` gate is the proof the setting drives
		 * playback (the base demo only ever showed the2x direction).
		 */
		"playerSpeed.speed": {
			audio: true,
			caption: "Playback speed setting",
			id: "playerSpeedSlow",
			pageType: "watch",
			run: async (page) => {
				await showCaption(page, "The speed is forced to 0.5x, half speed");
				await setOption(page, "playerSpeed.speed", 0.5);
				await enableFeature(page, "playerSpeed.enabled");

				await expect.poll(() => readRate(page), { timeout: 10_000 }).toBeCloseTo(0.5, 2);

				// Dwell on the half-speed crawl so the narration can be read.
				await page.waitForTimeout(2000);

				// Caption off before the pointer parks on the control bar.
				await hideCaption(page);
				// Park on the bar so the slow-crawling time readout reads.
				const bar = page.locator(".ytp-chrome-bottom");
				const box = await bar.boundingBox().catch(() => null);
				if (box && box.height > 0) {
					await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
				}
				await page.waitForTimeout(3300);
			},
			siteKey: "player-speed"
		}
	}
};
