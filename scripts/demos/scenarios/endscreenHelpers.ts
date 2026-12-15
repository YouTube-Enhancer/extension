/**
 * Shared helpers for the endscreen demo scenarios
 * (automaticallyShowMoreVideosOnEndScreen, hideEndScreenCards,
 * hideEndScreenCardsButton, hideEndscreenRecommendedVideos). Not a
 * feature: this module exports no scenario.
 */
import type { Page } from "@playwright/test";

import type { YouTubePlayerDiv } from "@/src/types";

import { turnOffAutoPlay } from "@/src/utils/_tests/autoPlay";
import { getValueFromYouTubePlayer, showEndScreen } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

/**
 * Drains an ad the way the specs do (5 s budget): seek the ad's own
 * playhead to its end and click skip as soon as it counts down. A
 * preroll holds `ended-mode` off indefinitely (first-session runs hit
 * this), which is what failed endScreenShowMore's staging.
 */
export async function drainAds(page: Page): Promise<void> {
	const deadline = Date.now() + 5_000;
	const adShowing = page.locator("#movie_player.ad-showing");
	const skipButton = page
		.locator(".ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern")
		.first();
	while ((await adShowing.count()) > 0 && Date.now() < deadline) {
		await page
			.evaluate(() => {
				const video = document.querySelector<HTMLVideoElement>("#movie_player.ad-showing video");
				if (!video) return;
				const { duration } = video;
				if (!Number.isFinite(duration) || duration <= 0) return;
				video.muted = true;
				video.currentTime = duration;
				if (video.paused) void video.play().catch(() => {});
			})
			.catch(() => undefined);
		if (await skipButton.isVisible().catch(() => false)) {
			await skipButton.click({ force: true, timeout: 1000 }).catch(() => undefined);
		}
		await page.waitForTimeout(500);
	}
}

/**
 * Autoplay off before the end-screen staging. The shared helper's
 * clicks are no-ops while the settings menu is closed (the row is
 * class-folded), and the player API flips aria but then the video never
 * reaches ended-mode (probed twice) — so drive it the way a user does:
 * park on the chrome, open the settings menu with a real click, click
 * the visible autonav row, close the menu.
 */
export async function ensureAutoplayOff(page: Page): Promise<void> {
	const readAria = () =>
		page.evaluate(
			() =>
				document.querySelector(".ytp-autonav-toggle-button")?.getAttribute("aria-checked") ?? null
		);
	if ((await readAria()) === "false") return;
	await showControls(page);
	await page
		.locator("button.ytp-settings-menu-button")
		.click({ force: true, timeout: 5_000 })
		.catch(() => undefined);
	const toggle = page.locator(".ytp-autonav-toggle");
	try {
		await toggle.waitFor({ state: "visible", timeout: 3_000 });
		await toggle.click({ force: true, timeout: 3_000 });
		await expect.poll(readAria, { timeout: 5_000 }).toBe("false");
	} catch {
		await page.keyboard.press("Escape").catch(() => undefined);
		await turnOffAutoPlay(page);
		return;
	}
	await page.keyboard.press("Escape").catch(() => undefined);
}

/**
 * True once YouTube has actually rendered an end screen card (display
 * not none), so the hide gates below are falsifiable — copied from the
 * hideEndScreenCards spec: without this, a hidden assertion could pass
 * against markup YouTube itself keeps folded away.
 */
export async function hasRenderedEndScreenCard(
	page: Page,
	selectors: readonly string[]
): Promise<boolean> {
	return page.evaluate(
		(list) =>
			list.some((selector) =>
				Array.from(document.querySelectorAll<HTMLElement>(selector)).some(
					(el) => getComputedStyle(el).display !== "none"
				)
			),
		[...selectors]
	);
}

/**
 * One nudge into ended-mode (spec copy): mute, seek near the end when
 * the playhead is far from it, resume a paused player, and report
 * whether YouTube's end screen is up.
 */
export async function isAtEndScreen(page: Page, target: number): Promise<boolean> {
	return page.evaluate(async (seekTarget) => {
		// tsx keepNames wraps `const isEnded = …` in a page-side __name; the
		// identity shim keeps it resolvable (capabilities.ts pattern).
		(window as unknown as { __name?: (fn: unknown) => unknown }).__name ??= (fn) => fn;
		const isEnded = () => document.querySelector("#movie_player.ended-mode") !== null;
		if (isEnded()) return true;
		const player = document.querySelector<YouTubePlayerDiv>("div#movie_player");
		const video = document.querySelector<HTMLVideoElement>(".html5-main-video");
		if (!player || !video) return false;
		video.muted = true;
		// Re-kick the buffer whenever the tail has not loaded yet: the
		// autoPlay fixture's playhead sat at readyState1 forever when the
		// nudge only re-seeked while far from the target (probe 2026-12-12).
		if (video.currentTime < seekTarget - 5 || video.readyState < 2) {
			await player.seekTo(seekTarget, true);
		}
		video.play().catch(() => {});
		return isEnded();
	}, target);
}

/**
 * Get the player into ended-mode inside the clip: seek to the last
 * seconds (showEndScreen), then nudge until `ended-mode` attaches. The
 * caller must have turned autoplay off first or YouTube walks to the
 * next video mid-demo.
 *
 * Stages on the default watch fixture (dQw4w9WgXcQ) on purpose: the
 * `endScreenCards` fixture (GBHR9XZazv4) is 93 minutes, and its tail
 * never buffers inside a clip (probe 2026-12-12: readyState stuck at 0,
 * playback error at t+22 s). The default fixture reaches ended-mode in
 * ~3 s and carries four creator cards (same probe), so the endscreen
 * scenarios drop the `endScreenCards` requirement rather than pay for
 * a seek that cannot land.
 */
export async function reachEndedMode(page: Page): Promise<void> {
	await showEndScreen(page, "watch");
	const duration = (await getValueFromYouTubePlayer(page, "getDuration", "watch")) ?? 0;
	const target = Math.max(0, duration - 1);
	await expect
		.poll(
			async () => {
				await drainAds(page);
				return isAtEndScreen(page, target);
			},
			{ intervals: [1000], timeout: 20_000 }
		)
		.toBe(true);
}

/** Keeps the control bar on camera (pointer rests on the chrome itself). */
export async function showControls(page: Page): Promise<void> {
	const bar = page.locator(".ytp-chrome-bottom");
	const box = await bar.boundingBox().catch(() => null);
	if (box && box.height > 0) {
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
		await page.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2, { steps: 4 });
	} else {
		const player = await page.locator("#movie_player").boundingBox();
		if (player) {
			await page.mouse.move(player.x + player.width / 2, player.y + player.height - 12, {
				steps: 8
			});
		}
	}
}
