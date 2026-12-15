import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { getValueFromYouTubePlayer } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Automatic quality adjustment: the
 * demo shows the player's own Quality row changing value. The target is
 * chosen at runtime — enforcing the level Auto already picked (the fixture
 * often sits at Auto 720p) changed nothing on camera, which is exactly the
 * bug the first recording shipped. Gate is the player's reported quality;
 * the menu is the presentation.
 */
export const playerQuality: DemoScenario = {
	caption: "Automatic quality adjustment",
	featureId: "playerQuality",
	id: "playerQuality",
	pageType: "watch",
	run: async (page) => {
		await showCaption(page, "Keep an eye on the Quality row");
		// Read the room BEFORE anything else: current level and what the
		// player actually offers, so the target is guaranteed to differ.
		const current = await getValueFromYouTubePlayer(page, "getPlaybackQuality", "watch");
		const available =
			(await getValueFromYouTubePlayer(page, "getAvailableQualityLevels", "watch")) ?? [];
		// Prefer a visible step UP (the feature's pitch: lock a higher level
		// and keep it); fall down the ladder for whatever differs and exists.
		const target = (["hd1080", "hd2160", "hd1440", "hd720", "large"] as const).find(
			(level) => level !== current && available.includes(level)
		);
		if (!target) {
			throw new Error(`no offered quality level differs from the current one (${String(current)})`);
		}

		await ensurePlayerControlsVisible(page, "watch");
		const player = await page.locator("#movie_player").boundingBox();
		if (!player) throw new Error("player has no bounding box");
		await page.mouse.move(player.x + player.width * 0.5, player.y + player.height * 0.8, {
			steps: 12
		});
		await page.waitForTimeout(2000);

		// Caption off before the pointer clicks the settings button.
		await hideCaption(page);
		// Beat 1: the settings menu open on the Quality row, as it is now
		// (e.g. "Auto (720p)").
		// `:not(#yte-feature-menu)` — the extension's own menu reuses
		// YouTube's `ytp-settings-menu` class and would break strict mode.
		const settingsMenu = page.locator(".ytp-settings-menu:not(#yte-feature-menu)");
		await page.locator(".ytp-settings-button").click();
		await expect(settingsMenu).toBeVisible();
		await showCaption(page, "The Quality row reads its current level");
		await page.waitForTimeout(2000);
		await page.keyboard.press("Escape");

		await setOption(page, "playerQuality.quality", target);
		await enableFeature(page, "playerQuality.enabled");
		await showCaption(page, "Set the quality to a fixed level");

		// Sanity gate: the player must actually report the enforced level.
		await expect
			.poll(() => getValueFromYouTubePlayer(page, "getPlaybackQuality", "watch"), {
				timeout: 30_000
			})
			.toBe(target);

		// Beat 2: same row, now reading the fixed target (no "Auto" prefix).
		await page.waitForTimeout(2000);
		// Caption off before the pointer clicks the settings button again.
		await hideCaption(page);
		await page.locator(".ytp-settings-button").click();
		await expect(settingsMenu).toBeVisible();
		await showCaption(page, "Auto is gone, the row just reads the level");
		await page.waitForTimeout(1400);
		await page.keyboard.press("Escape");
		await page.waitForTimeout(800);
		await hideCaption(page);
	},
	siteKey: "automatic-quality-adjustment"
};
