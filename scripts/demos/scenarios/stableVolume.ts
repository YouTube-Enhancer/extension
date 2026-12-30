import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * YouTube's gear menu, excluding the extension's own menu, which reuses the
 * `ytp-settings-menu` class (playerQuality's note: strict mode would trip on both).
 */
const SETTINGS_MENU = ".ytp-settings-menu:not(#yte-feature-menu)";

/** Parks the pointer over the video so the control bar (and its gear) comes up. */
async function approachControls(page: Page): Promise<void> {
	await ensurePlayerControlsVisible(page, "watch");
	const player = await page.locator("#movie_player").boundingBox();
	if (!player) throw new Error("player has no bounding box");
	await page.mouse.move(player.x + player.width * 0.5, player.y + player.height * 0.85, {
		steps: 12
	});
	await page.waitForTimeout(700);
}

/**
 * Puts the preference where a clip needs it before the feature is enabled, through YouTube's
 * own player API (the setter the gear-menu toggle drives), so a later flip can only be the
 * feature's doing. An already-there answer passes without a write. Verbatim from the
 * stableVolume spec, whose selectors were probed on the watch player.
 */
async function ensurePreference(page: Page, desired: 0 | 1): Promise<void> {
	await expect
		.poll(
			async () =>
				page.evaluate((target) => {
					// tsx keepNames wraps `const normalize = …` in a page-side __name; the
					// identity shim keeps it resolvable (videoHistory.ts precedent).
					(window as unknown as { __name?: (fn: unknown) => unknown }).__name ??= (fn) => fn;
					const player = document.querySelector("#movie_player");
					if (!player) return false;
					const candidate = player as {
						getDrcUserPreference?: () => unknown;
						setDrcUserPreference?: (preference: number) => void;
					};
					if (
						typeof candidate.getDrcUserPreference !== "function" ||
						typeof candidate.setDrcUserPreference !== "function"
					) {
						return false;
					}
					const normalize = (raw: unknown): null | number => {
						if (raw === 0 || raw === 1) return raw;
						if (raw === true || raw === "1") return 1;
						if (raw === false || raw === "0") return 0;
						return null;
					};
					try {
						if (normalize(candidate.getDrcUserPreference()) === target) return true;
						candidate.setDrcUserPreference(target);
						return normalize(candidate.getDrcUserPreference()) === target;
					} catch {
						return false;
					}
				}, desired),
			{ intervals: [300], timeout: 15000 }
		)
		.toBe(true);
}

/** Whether this load's video carries a DRC audio track, the thing Stable Volume acts on. */
async function hasDrcTrack(page: Page): Promise<boolean> {
	return page.evaluate(() => {
		const player = document.querySelector("#movie_player") as {
			hasDrcAudioTrack?: () => boolean;
		};
		try {
			return player?.hasDrcAudioTrack?.() === true;
		} catch {
			return false;
		}
	});
}

/** Opens YouTube's settings menu with a real click; the pointer is already resting on the bar. */
async function openSettingsMenu(page: Page): Promise<void> {
	const gear = page.locator(".ytp-settings-button");
	await expect(gear).toBeVisible({ timeout: 5_000 });
	await gear.click();
	await expect(page.locator(SETTINGS_MENU)).toBeVisible({ timeout: 5_000 });
}

/** Parks the real pointer on the Stable Volume row, so the tick change happens under the cursor. */
async function parkOnStableVolumeRow(page: Page): Promise<void> {
	const box = await stableVolumeRow(page).boundingBox();
	if (!box) throw new Error("Stable Volume row has no bounding box");
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
}

/** The player's DRC (Stable Volume) preference as 0 (off) or 1 (on); null when no player can answer. */
async function readPreference(page: Page): Promise<null | number> {
	return page.evaluate(() => {
		const player = document.querySelector("#movie_player");
		if (!player) return null;
		const candidate = player as { getDrcUserPreference?: () => unknown };
		if (typeof candidate.getDrcUserPreference !== "function") return null;
		try {
			const raw = candidate.getDrcUserPreference();
			if (raw === 0 || raw === 1) return raw;
			if (raw === true || raw === "1") return 1;
			if (raw === false || raw === "0") return 0;
			return null;
		} catch {
			return null;
		}
	});
}

/**
 * The row's checked state read the way the spec reads it: `aria-checked === "true"`, null when
 * this load's menu offers no row at all (a null never satisfies either clip's gate).
 */
async function readStableVolumeRow(page: Page): Promise<boolean | null> {
	return page.evaluate((menuSelector) => {
		const menu = document.querySelector<HTMLDivElement>(menuSelector);
		const item = menu?.querySelector<HTMLElement>(".ytp-drc-menu-item");
		return item ? item.getAttribute("aria-checked") === "true" : null;
	}, SETTINGS_MENU);
}

/**
 * Waits the track out, then fails by name when the fixture cannot show the row: the gear menu
 * only offers Stable Volume for videos that carry a DRC audio track (the spec's probe), so a
 * clip without one would have nothing on camera to read. The spec skips here; a demo run has
 * no runner to skip in, so it throws instead.
 */
async function requireDrcTrack(page: Page): Promise<void> {
	const deadline = Date.now() + 15_000;
	do {
		if (await hasDrcTrack(page)) return;
		await page.waitForTimeout(500);
	} while (Date.now() < deadline);
	throw new Error(
		"this fixture video carries no DRC audio track, so the settings menu offers no Stable Volume row"
	);
}

/** The gear menu's Stable Volume row (`div.ytp-menuitem.ytp-drc-menu-item`, the spec's probe). */
function stableVolumeRow(page: Page) {
	return page.locator(`${SETTINGS_MENU} .ytp-drc-menu-item`).first();
}

/**
 * Automatically set stable volume: the feature forces YouTube's own Stable Volume (DRC)
 * player preference to the configured mode, and the gear menu's Stable Volume checkbox is the
 * only thing on camera that can show it. Both clips stage the preference through YouTube's own
 * setter (the spec's ensurePreference), open the menu to read the row before the change, then
 * re-open it after, the way audioOriginal reads its Audio track row. Gates are the spec's
 * preference read plus the row's `aria-checked`, never our own body state, so each one fails by
 * name when the force did not land. Base forces off (the shipped mode) against a staged on;
 * the mode clip runs the feature already holding off and proves the other value flips it on.
 * Both sit on the `videoHistory` fixture, the watch fixture probed to carry a DRC track.
 */
export const stableVolume: FeatureDemo<"stableVolume"> = {
	base: {
		caption: "Automatically set stable volume",
		id: "stableVolume",
		pageType: "watch",
		requirements: ["videoHistory"],
		run: async (page) => {
			// Pin the mode (a demo never leans on a persisted default) and stage the
			// preference ON, so the force below can only be the feature's doing.
			await setOption(page, "stableVolume.mode", "off");
			await requireDrcTrack(page);
			await ensurePreference(page, 1);

			await approachControls(page);

			// Pre-state on camera: the Stable Volume row reads on (the staged answer).
			await openSettingsMenu(page);
			const row = stableVolumeRow(page);
			await expect(row).toBeVisible({ timeout: 10_000 });
			await expect.poll(() => readStableVolumeRow(page), { timeout: 5_000 }).toBe(true);
			await parkOnStableVolumeRow(page);
			await showCaption(page, "Stable Volume reads on in the player settings menu");
			await page.waitForTimeout(2200);
			await hideCaption(page);
			await page.keyboard.press("Escape");

			// The feature forces it off; gate = the spec's preference read, not our state.
			await showCaption(page, "The feature forces Stable Volume off on this video");
			await enableFeature(page, "stableVolume.enabled");
			await expect.poll(() => readPreference(page), { timeout: 15_000 }).toBe(0);

			// The reveal: the same row again, now unchecked (caption still up while
			// the menu opens, so the flip has narration over it).
			await openSettingsMenu(page);
			await expect(row).toBeVisible({ timeout: 10_000 });
			await expect.poll(() => readStableVolumeRow(page), { timeout: 5_000 }).toBe(false);
			await parkOnStableVolumeRow(page);
			await page.waitForTimeout(800);
			await hideCaption(page);

			await showCaption(page, "Stable Volume now reads off in the player settings menu");
			await page.waitForTimeout(2200);
			await hideCaption(page);
			// Closing frame: the open menu itself reads the end state (the pointer
			// rests on the row, so the bar and menu stay up).
			await page.waitForTimeout(600);
		},
		siteKey: "automatically-set-stable-volume"
	},
	featureId: "stableVolume",
	settings: {
		/**
		 * The mode setting: mode off is the shipped default and the base clip's
		 * direction, so this clip proves the other value. The feature is already
		 * running with the row off when the mode flips to on, so the config write
		 * is the only thing that can move the preference (the spec's
		 * onConfigChange beat) and the re-opened menu shows the row checked.
		 */
		"stableVolume.mode": {
			caption: "Stable volume state",
			id: "stableVolumeMode",
			pageType: "watch",
			requirements: ["videoHistory"],
			run: async (page) => {
				// Pin the mode off, stage ON so the enable has something to switch
				// off, then enable: the feature is live and holding its target
				// before any menu work (the spec's force gate).
				await setOption(page, "stableVolume.mode", "off");
				await requireDrcTrack(page);
				await ensurePreference(page, 1);
				await enableFeature(page, "stableVolume.enabled");
				await expect.poll(() => readPreference(page), { timeout: 15_000 }).toBe(0);

				await approachControls(page);

				// Pre-state on camera: mode off, so the row reads off.
				await openSettingsMenu(page);
				const row = stableVolumeRow(page);
				await expect(row).toBeVisible({ timeout: 10_000 });
				await expect.poll(() => readStableVolumeRow(page), { timeout: 5_000 }).toBe(false);
				await parkOnStableVolumeRow(page);
				await showCaption(page, "Stable Volume reads off while the mode is off");
				await page.waitForTimeout(2200);
				await hideCaption(page);
				await page.keyboard.press("Escape");

				// The mode write is the whole change: onConfigChange re-forces under
				// the new target, and nothing else can move the preference from 0.
				await showCaption(page, "Switching the mode on makes Stable Volume follow");
				await setOption(page, "stableVolume.mode", "on");
				await expect.poll(() => readPreference(page), { timeout: 15_000 }).toBe(1);

				// The reveal: the same row again, now checked (caption still up
				// while the menu opens).
				await openSettingsMenu(page);
				await expect(row).toBeVisible({ timeout: 10_000 });
				await expect.poll(() => readStableVolumeRow(page), { timeout: 5_000 }).toBe(true);
				await parkOnStableVolumeRow(page);
				await page.waitForTimeout(800);
				await hideCaption(page);

				await showCaption(page, "Stable Volume now reads on in the player settings menu");
				await page.waitForTimeout(2200);
				await hideCaption(page);
				// Closing frame: the open menu itself reads the end state.
				await page.waitForTimeout(600);
			},
			siteKey: "stable-volume-state"
		}
	}
};
