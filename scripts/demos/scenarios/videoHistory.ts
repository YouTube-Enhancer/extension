import type { Page } from "@playwright/test";

import type { YouTubePlayerDiv } from "@/src/types";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { reloadPage } from "@/src/utils/_tests/navigation";
import { waitForYoutubePlayerReady } from "@/src/utils/_tests/player";
import { readStoredState } from "@/src/utils/_tests/storage";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

/** Reads the history entry the feature stores for the video currently in the URL (spec copy). */
async function readStoredTimestamp(page: Page): Promise<number> {
	const videoId = new URL(page.url()).searchParams.get("v");
	if (!videoId) return 0;
	const { videoHistory } = (await readStoredState(page)) as {
		videoHistory?: { storage?: Record<string, { status: string; timestamp: number }> };
	};
	const entry = videoHistory?.storage?.[videoId];
	return entry?.status === "watching" ? entry.timestamp : 0;
}

export const videoHistory: FeatureDemo<"videoHistory"> = {
	/**
	 * Video history / resume prompt: the spec's exact
	 * recipe — seek a quarter in (its trick: far from a natural start), wait
	 * until the feature has PERSISTED the entry (polling storage, not a fixed
	 * sleep — my first attempt guessed3 s and the prompt never came), reload,
	 * and `#resume-prompt` rebuilds at load. Local store only: no auth
	 * dependency (reclassified AUTH→VIDEO after reading the spec).
	 */
	base: {
		caption: "Video history (resume prompt)",
		id: "videoHistory",
		pageType: "watch",
		requirements: ["videoHistory"],
		run: async (page) => {
			await setOption(page, "videoHistory.resumeType", "prompt");
			await enableFeature(page, "videoHistory.enabled");
			// Config beat: prompt mode is what makes the reload payoff visible.
			await showCaption(page, "Watch progress saves before the reload");
			// Dwell: the reload below destroys the caption, so give it a
			// fixed beat first.
			await page.waitForTimeout(2000);

			// Seek a quarter into the video (spec's seekToQuarterDuration).
			const seekTarget = await page.evaluate(async () => {
				const player = document.querySelector<YouTubePlayerDiv>("div#movie_player");
				if (!player?.getDuration || !player.seekTo) return null;
				const duration = await player.getDuration();
				if (!duration || duration < 30) return null;
				const target = Math.floor(duration * 0.25);
				await player.seekTo(target, true);
				return target;
			});
			if (seekTarget === null) throw new Error("player cannot seek (no duration)");

			// tsx (esbuild keepNames) injects `__name(...)` into the stringified
			// evaluate inside readStoredState — spec files never see this because
			// Playwright's own transform doesn't keep names. Identity shim, in
			// this document, after navigation (globals don't survive reloads;
			// reinstall if a future scenario reads storage post-reload).
			await page.evaluate(() => {
				(window as unknown as { __name?: (fn: unknown) => unknown }).__name ??= (fn) => fn;
			});

			// Wait for the feature's stored entry — the spec's
			// waitForStoredTimestamp, inlined: a fixed sleep is a guess.
			await expect
				.poll(
					async () => {
						const videoId = new URL(page.url()).searchParams.get("v");
						if (!videoId) return 0;
						const { videoHistory } = (await readStoredState(page)) as {
							videoHistory?: { storage?: Record<string, { timestamp: number }> };
						};
						return videoHistory?.storage?.[videoId]?.timestamp ?? 0;
					},
					{ timeout: 20_000 }
				)
				.toBeGreaterThanOrEqual(seekTarget - 1);

			// The prompt is created at load (spec's reload test).
			await reloadPage(page, "watch");
			// The caption element died with the old document; re-narrate the load.
			await showCaption(page, "The resume prompt appears after the reload");

			await expect(page.locator("#resume-prompt")).toBeAttached({ timeout: 15_000 });
			await expect(page.locator("#resume-prompt-button")).toBeVisible({ timeout: 10_000 });

			await page.waitForTimeout(2000);
			await hideCaption(page);
		},
		siteKey: "track-watched-videos"
	},
	featureId: "videoHistory",
	settings: {
		/**
		 * Resume type "automatic": stage a stored entry by seeking halfway
		 * in (far from the natural start, so the restore reads against the
		 * opening frame), switch the type away from the default prompt,
		 * reload, and the playhead must silently jump to the saved position
		 * with NO `#resume-prompt` card — the contrast the prompt half of
		 * the videoHistory demo never showed.
		 */
		"videoHistory.resumeType": {
			caption: "Resume automatically",
			id: "resumeTypeAutomatic",
			pageType: "watch",
			requirements: ["videoHistory"],
			run: async (page) => {
				await enableFeature(page, "videoHistory.enabled");
				// Config beat: this clip switches away from the default prompt.
				await showCaption(page, "Resume type is automatic, so there is no prompt");
				// Dwell: the reload below destroys the caption, so give it a
				// fixed beat first.
				await page.waitForTimeout(2000);
				await expect(page.locator("div#movie_player video")).toBeAttached();

				// Stage the stored entry: seek halfway in (a distinctive late
				// position) and wait for the feature to persist it
				// (spec's waitForStoredTimestamp).
				const seekTarget = await page.evaluate(async () => {
					const player = document.querySelector<
						HTMLDivElement & {
							getDuration?: () => number;
							seekTo?: (t: number, r: boolean) => Promise<void>;
						}
					>("div#movie_player");
					if (!player?.getDuration || !player.seekTo) return null;
					const duration = player.getDuration();
					if (!duration || duration < 30) return null;
					const target = Math.floor(duration * 0.5);
					await player.seekTo(target, true);
					return target;
				});
				if (seekTarget === null) throw new Error("player never reported a usable duration");
				await expect
					.poll(() => readStoredTimestamp(page), { timeout: 20_000 })
					.toBeGreaterThanOrEqual(seekTarget - 1);

				await setOption(page, "videoHistory.resumeType", "automatic");

				// The type only applies at the next load (no onConfigChange):
				// reload and the playhead must land on the stored position, promptless.
				await page.reload();
				await waitForYoutubePlayerReady(page, "watch");
				// The reload destroyed the first caption; narrate the silent jump.
				await showCaption(page, "The playhead jumps back to where you stopped");
				await expect(page.locator("#resume-prompt")).not.toBeAttached({ timeout: 10_000 });
				await expect
					.poll(
						() =>
							page.evaluate(() => {
								const video = document.querySelector<HTMLVideoElement>(".html5-main-video");
								return video ? video.currentTime : -1;
							}),
						{ timeout: 10_000 }
					)
					.toBeGreaterThanOrEqual(seekTarget - 2);

				// Dwell: the gates above are fast, so hold the caption over a
				// fixed beat before the pointer work moves to the seek bar.
				await page.waitForTimeout(2000);
				// Caption off: the subject now is the seek bar at the bottom.
				await hideCaption(page);
				// Hover the progress bar and park in the bottom strip so the
				// time display stays awake while the restored position reads.
				const bar = page.locator(".ytp-progress-bar");
				const box = await bar.boundingBox().catch(() => null);
				if (box && box.height > 0) {
					await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
				}
				await page.waitForTimeout(3000);
			},
			siteKey: "resume-type"
		}
	}
};
