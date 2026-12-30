import type { Page } from "@playwright/test";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensureCaptionsState } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { showControls, stageCaptioned } from "./autoCaptionsHelpers";

const MENU_TIMEOUT_MS = 15_000;

/** Closes the settings panel via the gear button, only while a panel is actually showing. */
async function closeSettingsMenu(page: Page): Promise<void> {
	await page.evaluate(() => {
		// The container hides while a submenu panel shows, so look at the panels themselves too.
		const anyVisible = [
			...document.querySelectorAll<HTMLElement>(".ytp-settings-menu .ytp-panel")
		].some(
			(panel) =>
				panel.getClientRects().length > 0 &&
				getComputedStyle(panel).visibility !== "hidden" &&
				getComputedStyle(panel).display !== "none"
		);
		const menu = document.querySelector<HTMLElement>(".ytp-settings-menu");
		const containerVisible =
			menu !== null &&
			menu.getClientRects().length > 0 &&
			getComputedStyle(menu).visibility !== "hidden";
		if (anyVisible || containerVisible) {
			document.querySelector<HTMLElement>("button.ytp-settings-button")?.click();
		}
	});
}

/**
 * Opens player settings -> Subtitles/CC -> Options (the spec's probed click path). The gear
 * click can land while controls are still fading in and miss, so it retries while no panel is
 * showing and the CC item is not listed yet. Ends only once the Options panel is on screen
 * showing a Font size value.
 */
async function openCaptionOptions(page: Page): Promise<void> {
	// Controls must be faded in first: a gear click on a faded-out chrome can miss, and the
	// later polls then satisfy against the closed menu's stale DOM items without anything
	// actually opening (Dec 2026 recording attempts).
	await showControls(page);
	await page.waitForTimeout(600);
	await page.evaluate(() =>
		document.querySelector<HTMLElement>("button.ytp-settings-button")?.click()
	);
	let lastGearClick = Date.now();
	await expect
		.poll(
			async () => {
				const state = await page.evaluate(() => {
					const menu = document.querySelector<HTMLElement>(".ytp-settings-menu");
					const panelVisible =
						menu !== null &&
						menu.getClientRects().length > 0 &&
						getComputedStyle(menu).visibility !== "hidden";
					const hasCcItem = [...document.querySelectorAll<HTMLElement>(".ytp-menuitem")].some(
						(item) => /subtitles\/cc/i.test(item.textContent ?? "")
					);
					return { hasCcItem, panelVisible };
				});
				if (state.hasCcItem) return true;
				if (!state.panelVisible && Date.now() - lastGearClick > 2000) {
					lastGearClick = Date.now();
					await page.evaluate(() =>
						document.querySelector<HTMLElement>("button.ytp-settings-button")?.click()
					);
				}
				return false;
			},
			{ timeout: MENU_TIMEOUT_MS }
		)
		.toBe(true);
	await page.evaluate(() => {
		[...document.querySelectorAll<HTMLElement>(".ytp-menuitem")]
			.find((item) => /subtitles\/cc/i.test(item.textContent ?? ""))
			?.click();
	});
	await expect
		.poll(() => page.evaluate(() => document.querySelector("button.ytp-panel-options") !== null), {
			timeout: MENU_TIMEOUT_MS
		})
		.toBe(true);
	await page.evaluate(() =>
		document.querySelector<HTMLElement>("button.ytp-panel-options")?.click()
	);
	await expect
		.poll(async () => readFontSizePercent(page), { timeout: MENU_TIMEOUT_MS })
		.not.toBeNull();
}

/**
 * The `fontSizeIncrement` YouTube persisted for the caption font size (the feature's write,
 * read back the way its spec reads it): 200% is 2. Null while YouTube has written none.
 */
async function readFontSizeIncrement(page: Page): Promise<null | number> {
	return page.evaluate(() => {
		const raw = localStorage.getItem("yt-player-caption-display-settings");
		if (!raw) return null;
		try {
			const envelope = JSON.parse(raw) as { data?: string };
			if (typeof envelope.data !== "string") return null;
			const data = JSON.parse(envelope.data) as { fontSizeIncrement?: unknown };
			return typeof data.fontSizeIncrement === "number" ? data.fontSizeIncrement : null;
		} catch {
			return null;
		}
	});
}

/**
 * The Font size value ("100%", "200%", ...) in the on-screen CC Options panel, or null while
 * the panel is hidden. Visibility is judged on the row and its panel: the settings container
 * hides while a submenu panel shows, and YouTube keeps the closed menu's DOM (with its last
 * values) in the page, so an ungated read passes with nothing visible.
 */
async function readFontSizePercent(page: Page): Promise<null | string> {
	return page.evaluate(() => {
		const labels = [...document.querySelectorAll<HTMLElement>(".ytp-menuitem-label")];
		const label = labels.find((el) => (el.textContent ?? "").trim() === "Font size");
		if (!label) return null;
		const panel = label.closest<HTMLElement>(".ytp-panel");
		for (const el of [label, panel]) {
			if (!el) continue;
			if (el.getClientRects().length === 0) return null;
			const style = getComputedStyle(el);
			if (style.visibility === "hidden" || style.display === "none") return null;
		}
		const item = label.closest<HTMLElement>(".ytp-menuitem");
		const content = item?.querySelector<HTMLElement>(".ytp-menuitem-content");
		return content?.textContent?.trim() ?? null;
	});
}

/**
 * Default subtitle size: the CC Options panel's Font size row reads YouTube's own size, then
 * enabling the feature at 200% moves the row on camera.
 *
 * Gates = the persisted increment reaching 2 (200%) plus the on-screen Font size row reading
 * "200%". Playback caption segments are deliberately NOT the staging: they never render in
 * the automation environment (probed Dec 2026 - plain Chromium, headed and headless, manual
 * and ASR fixtures alike: the timedtext cue fetch never happens and the caption window stays
 * empty), while the settings panel renders reliably. No fixture change fixes that here.
 */
export const defaultSubtitleSize: DemoScenario = {
	caption: "Default subtitle size",
	featureId: "defaultSubtitleSize",
	id: "defaultSubtitleSize",
	pageType: "watch",
	run: async (page) => {
		await stageCaptioned(page);
		if (!(await ensureCaptionsState(page, true))) {
			throw new Error("captions could not be turned on");
		}
		await showCaption(page, "The menu starts at YouTube's default size");
		await openCaptionOptions(page);
		await page.waitForTimeout(2200);
		await hideCaption(page);
		await closeSettingsMenu(page);
		await page.waitForTimeout(700);

		await showCaption(page, "The menu now shows 200% selected");
		await setOption(page, "defaultSubtitleSize.size", "200%");
		await enableFeature(page, "defaultSubtitleSize.enabled");
		await expect
			.poll(async () => readFontSizeIncrement(page), { timeout: MENU_TIMEOUT_MS })
			.toBe(2);
		// The feature reloads the captions module right after applying (~1s in), which can close
		// a settings panel opened in that window; reopen until the 200% row is caught on screen -
		// by the second attempt the reload has settled and the panel stays up for the dwell.
		let shown200Percent = false;
		for (let attempt = 0; attempt < 3 && !shown200Percent; attempt++) {
			try {
				await openCaptionOptions(page);
				await expect.poll(async () => readFontSizePercent(page), { timeout: 6000 }).toBe("200%");
				shown200Percent = true;
			} catch {
				await closeSettingsMenu(page);
				await page.waitForTimeout(800);
			}
		}
		if (!shown200Percent) throw new Error("Font size row never showed 200% on screen");
		// Hold the panel open longer so the 200% row reads on camera.
		await page.waitForTimeout(4000);
		await hideCaption(page);
		await closeSettingsMenu(page);
		await showControls(page);
		await page.waitForTimeout(1200);
	},
	siteKey: "default-subtitle-size"
};
