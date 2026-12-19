import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/stableVolume/index.metadata";
import { expectToStay } from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature, setOption } from "@/src/utils/_tests/features";
import {
	navigateToLiveOrSkip,
	navigateToPageType,
	reloadPage,
	spaNavigateToRelatedVideo
} from "@/src/utils/_tests/navigation";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import { settingsPanelMenuSelector } from "@/src/utils/dom/selectors";
import {
	expect,
	test,
	verifyLoadsAtDefaults,
	verifyNonTargetSilence,
	verifyShippedDefaults
} from "@/tests/harness";

// The feature's pages, from its metadata. Both surfaces carry the same player and the same DRC
// preference API; the preference itself is one localStorage entry shared by every surface, so the
// assertions read it off #movie_player wherever the player exists.
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const { live, watch } = pageTypeRecord;

/**
 * Puts the preference where a test needs it before the feature is enabled, through YouTube's own
 * player API - the setter the gear-menu toggle drives - so a later flip can only be the feature's
 * doing. An already-there answer passes without a write.
 */
async function ensurePreference(page: Page, desired: 0 | 1): Promise<void> {
	await expect
		.poll(
			async () =>
				page.evaluate((target) => {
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

/** Whether this load's video carries a DRC audio track - the thing Stable Volume acts on. */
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

/**
 * The gear menu's own Stable Volume checkbox (`div.ytp-menuitem.ytp-drc-menu-item`, probed on the
 * watch player 2026-12-19), read the way the ambient-mode feature primes the lazily filled panel:
 * opened and closed once while hidden, then read out of the DOM, and left un-hidden either way.
 * Priming waits out a showing ad, because an ad fills the panel with its own reduced menu, which
 * would deny the row for the rest of the document. Resolves to null when the panel offers no row.
 */
async function readMenuState(page: Page): Promise<boolean | null> {
	const deadline = Date.now() + 15_000;
	do {
		const state = await page.evaluate((menuSelector) => {
			const menu = document.querySelector<HTMLDivElement>(menuSelector);
			if (!menu) return null;
			const panel = menu.querySelector<HTMLDivElement>("div.ytp-panel-menu");
			const settingsButton = document.querySelector<HTMLButtonElement>(
				"button.ytp-settings-button"
			);
			if (!panel || !settingsButton) return null;
			const player = document.querySelector("#movie_player");
			if (player?.classList.contains("ad-showing")) return null;
			if (!panel.hasChildNodes()) {
				// The panel fills lazily; the double press opens and closes it once, out of sight.
				menu.classList.add("hidden");
				settingsButton.click();
				settingsButton.click();
			}
			menu.classList.remove("hidden");
			const item = menu.querySelector<HTMLElement>(".ytp-drc-menu-item");
			if (settingsButton.getAttribute("aria-expanded") === "true") settingsButton.click();
			return item ? item.getAttribute("aria-checked") === "true" : null;
		}, settingsPanelMenuSelector);
		if (state !== null) return state;
		await page.waitForTimeout(500);
	} while (Date.now() < deadline);
	return null;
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

test.describe("stableVolume", () => {
	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults("stableVolume");
	});

	for (const pageType of testPages) {
		test(`loads ${pageType} cleanly at its defaults`, async ({ page }) => {
			await verifyLoadsAtDefaults(page, pageType);
		});
	}

	test("raises no errors on a non-target page", async ({ page }) => {
		test.skip(nonTargetPage === undefined, "every page type belongs to this feature");
		if (!nonTargetPage) return;
		await verifyNonTargetSilence(page, nonTargetPage, "stableVolume");
	});

	for (const pageType of testPages) {
		test(`forces stable volume off on ${pageType}`, async ({ page }) => {
			if (pageType === live) {
				// The stream hunt eats most of the default budget before the feature can act.
				test.setTimeout(test.info().timeout + 240_000);
				await navigateToLiveOrSkip(page);
			} else {
				await navigateToPageType(page, pageType);
			}
			// On means the feature has something to switch off, so the final read can only be the
			// feature's doing.
			await ensurePreference(page, 1);
			await enableFeature(page, "stableVolume.enabled");
			await expect.poll(() => readPreference(page), { timeout: 15000 }).toBe(0);
		});
	}

	test(`shows stable volume off in the player settings menu on ${watch}`, async ({ page }) => {
		// The gear menu only offers the Stable Volume row for videos that carry a DRC audio track;
		// of the watch fixtures, epUk3T2Kfno (the one tagged videoHistory) was probed with one and
		// the default dQw4w9WgXcQ without, so the row's absence on any future fixture is a named
		// skip below rather than a mystery failure.
		await navigateToPageType(page, watch, ["videoHistory"]);
		test.skip(!(await hasDrcTrack(page)), "this fixture video carries no DRC audio track");
		await ensurePreference(page, 1);
		await enableFeature(page, "stableVolume.enabled");
		await expect.poll(() => readPreference(page), { timeout: 15000 }).toBe(0);
		const menuState = await readMenuState(page);
		test.skip(
			menuState === null,
			"this load's player settings menu offers no Stable Volume row to read"
		);
		expect(menuState).toBe(false);
		// The priming press must not leave the menu hidden from the viewer.
		await expect(page.locator(settingsPanelMenuSelector)).not.toHaveClass(/(^|\s)hidden(\s|$)/);
	});

	test(`leaves stable volume untouched by default on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await ensurePreference(page, 1);
		// Nothing is enabled and no config is written: with the shipped default the feature must
		// never write the preference, so the state the test set up has to hold.
		await expectToStay(async () => readPreference(page), 1, {
			durationMs: 5000,
			intervalMs: 500,
			page
		});
	});

	test(`restores the previous preference when disabled on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await ensurePreference(page, 1);
		await enableFeature(page, "stableVolume.enabled");
		await expect.poll(() => readPreference(page), { timeout: 15000 }).toBe(0);
		await disableFeature(page, "stableVolume.enabled");
		await expect.poll(() => readPreference(page), { timeout: 15000 }).toBe(1);
		await enableFeature(page, "stableVolume.enabled");
		await expect.poll(() => readPreference(page), { timeout: 15000 }).toBe(0);
	});

	test(`persists the forced preference after a full page reload on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "stableVolume.enabled");
		await expect.poll(() => readPreference(page), { timeout: 15000 }).toBe(0);
		// Back on before the reload so the fresh player boots with stable volume on; without this
		// the post-reload read cannot tell the extension re-forcing from YouTube remembering off.
		await ensurePreference(page, 1);
		await reloadPage(page, watch);
		await expect.poll(() => readPreference(page), { timeout: 20000 }).toBe(0);
	});

	test(`re-forces after an in-page navigation on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "stableVolume.enabled");
		await expect.poll(() => readPreference(page), { timeout: 15000 }).toBe(0);
		// Back on mid-session: nothing observes the preference once the force task resolves, so the
		// assertion after the navigation depends on onNavigate alone.
		await ensurePreference(page, 1);
		await spaNavigateToRelatedVideo(page);
		await expect.poll(() => readPreference(page), { timeout: 20000 }).toBe(0);
	});

	test(`follows the stable volume mode setting on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		// Off under the shipped default mode, so forcing it on below is a change the config write
		// has to make through onConfigChange.
		await ensurePreference(page, 0);
		await enableFeature(page, "stableVolume.enabled");
		await setOption(page, "stableVolume.mode", "on");
		await expect.poll(() => readPreference(page), { timeout: 15000 }).toBe(1);
		await setOption(page, "stableVolume.mode", "off");
		await expect.poll(() => readPreference(page), { timeout: 15000 }).toBe(0);
	});
});
