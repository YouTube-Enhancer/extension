import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/automaticallyDisableAutoPlay/index.metadata";
import { expectToStay } from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import {
	navigateToPageType,
	reloadPage,
	spaNavigateToFirstVideo,
	spaNavigateToRelatedVideo
} from "@/src/utils/_tests/navigation";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { resolvePageTypes } from "@/src/utils/_tests/utils";
import { expect, test } from "@/tests/harness";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const { channel_videos: channelVideosPage, watch } = pageTypeRecord;

async function getAutoPlayState(page: Page) {
	const toggle = page.locator(".ytp-autonav-toggle-button");
	await expect(toggle).toHaveAttribute("aria-checked", /^(true|false)$/);
	const value = await toggle.getAttribute("aria-checked");
	return value === "true";
}

/**
 * YouTube's newer control bar sometimes folds its low-priority buttons away on load, the autoplay toggle among
 * them: the toggle stays in the DOM with an inline `display: none`, its expander is hidden as well, and a click
 * through the toggle's own handler changes nothing (probed 2026-09-04; not reproducible on demand). The feature
 * under test waits out the fold and then clicks, since only a real click reliably flips the state and persists
 * the choice to the account; a fresh load usually unfolds the toggle, so one reload is tried before the test
 * stops with a reason.
 */
async function setAutoPlayState(page: Page, enabled: boolean) {
	const toggle = page.locator(".ytp-autonav-toggle");
	await expect(toggle).toBeAttached();
	if (!(await toggle.isVisible())) {
		await reloadPage(page, watch);
		await expect(toggle).toBeAttached();
		// The fold right after a load is transient startup state, not the permanent documented fold:
		// it clears itself within seconds, and one controls nudge unfolds it too (probed 2026-11-19,
		// 5/5 loads visible by +6 s idle or after one mousemove). Only a toggle still folded after
		// both is the honest "neither the test nor the feature can click it" skip.
		await ensurePlayerControlsVisible(page, watch);
		await expect
			.poll(() => toggle.isVisible(), { intervals: [500], timeout: 8000 })
			.toBe(true)
			.catch(() => {});
	}
	test.skip(
		!(await toggle.isVisible()),
		"YouTube folded the autoplay toggle away on this load, so neither the test nor the feature can click it"
	);
	const currentState = await getAutoPlayState(page);
	if (currentState !== enabled) {
		await toggle.click();
		await expect.poll(() => getAutoPlayState(page), { timeout: 10000 }).toBe(enabled);
	}
}

test.describe("automaticallyDisableAutoPlay", () => {
	for (const pageType of testPages) {
		test(`disables autoplay on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType, ["autoPlay"]);
			await setAutoPlayState(page, true);
			await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
			await expect.poll(() => getAutoPlayState(page), { timeout: 10000 }).toBe(false);
		});
		test(`does not re-enable autoplay when disabled on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType, ["autoPlay"]);
			await setAutoPlayState(page, false);
			await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
			// Autoplay is already off, so a single poll would pass on its first sample. Watch the state for longer
			// than the enable task's settle window (10 x 300 ms) so a stray click would be observed.
			await expectToStay(() => getAutoPlayState(page), false, {
				durationMs: 4000,
				intervalMs: 500,
				page
			});
			await disableFeature(page, "automaticallyDisableAutoPlay.enabled");
			await expectToStay(() => getAutoPlayState(page), false, {
				durationMs: 4000,
				intervalMs: 500,
				page
			});
		});
		test(`restores autoplay when disabled after being enabled on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType, ["autoPlay"]);
			await setAutoPlayState(page, true);
			await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
			await expect.poll(() => getAutoPlayState(page), { timeout: 10000 }).toBe(false);
			await disableFeature(page, "automaticallyDisableAutoPlay.enabled");
			await expect.poll(() => getAutoPlayState(page), { timeout: 10000 }).toBe(true);
			await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
			await expect.poll(() => getAutoPlayState(page), { timeout: 10000 }).toBe(false);
		});
		test(`does not disable autoplay by default on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType, ["autoPlay"]);
			await setAutoPlayState(page, true);
			// Nothing is enabled and no config is written: with the shipped default the feature
			// must never click the toggle off, so the state the test set up has to hold.
			await expectToStay(() => getAutoPlayState(page), true, {
				durationMs: 4000,
				intervalMs: 500,
				page
			});
		});
		test(`persists disable after full page reload on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType, ["autoPlay"]);
			await setAutoPlayState(page, true);
			await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
			await expect.poll(() => getAutoPlayState(page), { timeout: 10000 }).toBe(false);
			// Turn autoplay back on so YouTube restores it on the next load; without this the post-reload assertion
			// cannot tell the extension re-applying the override from YouTube simply remembering the off state.
			await setAutoPlayState(page, true);
			await reloadPage(page, pageType);
			// Fresh player boot plus the enable task's own retries stretches well past 15s under
			// profiling load before the feature can re-apply the override, so the poll allows 30.
			await expect.poll(() => getAutoPlayState(page), { timeout: 30000 }).toBe(false);
		});
	}

	// The cases below run on watch only: makeNavigateTask and makeEnableTask have no page branch beyond isWatchPage().
	test(`keeps autoplay on for the current video after the user turns it on, but disables it on the next video on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch, ["autoPlay"]);
		await setAutoPlayState(page, true);
		await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
		await expect.poll(() => getAutoPlayState(page), { timeout: 10000 }).toBe(false);
		// The user overrules the extension for the current video only: the trusted-click latch ends the override
		// here, but it resets on navigation, so the next video is switched off again.
		await setAutoPlayState(page, true);
		await expectToStay(() => getAutoPlayState(page), true, {
			durationMs: 3000,
			intervalMs: 500,
			page
		});
		await spaNavigateToRelatedVideo(page);
		// YouTube rebuilds the toggle from the account's setting about a second after an in-page navigation, so
		// the navigate task has its retry window to switch it off again; poll well past that window.
		await expect.poll(() => getAutoPlayState(page), { timeout: 15000 }).toBe(false);
		await expectToStay(() => getAutoPlayState(page), false, {
			durationMs: 4000,
			intervalMs: 500,
			page
		});
	});
	test(`disables autoplay even when hideAutoplayButton hides the toggle on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch, ["autoPlay"]);
		await setAutoPlayState(page, true);
		// Hide Autoplay Button hides the toggle with a stylesheet `display: none !important`, which must not be
		// mistaken for YouTube's inline fold: the scripted click still lands and switches autoplay off.
		await enableFeature(page, "hideAutoplayButton.enabled");
		await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
		await expect.poll(() => getAutoPlayState(page), { timeout: 15000 }).toBe(false);
	});
	test(`disables autoplay after an in-page navigation from ${channelVideosPage} onto a watch page`, async ({
		page
	}) => {
		await navigateToPageType(page, watch, ["autoPlay"]);
		// YouTube remembers the autonav preference across loads, so turning it on here is what makes the video reached
		// below start with autoplay on and the final assertion depend on the feature.
		await setAutoPlayState(page, true);
		await navigateToPageType(page, channelVideosPage);
		// channel_videos is outside includePages, so enabling here only records the config: no lifecycle hook runs.
		await enableFeature(page, "automaticallyDisableAutoPlay.enabled");
		// The single-page navigation is what makes the dependencies met, so onEnable and onNavigate both run from it.
		await spaNavigateToFirstVideo(page);
		await expect.poll(() => getAutoPlayState(page), { timeout: 15000 }).toBe(false);
	});
});
