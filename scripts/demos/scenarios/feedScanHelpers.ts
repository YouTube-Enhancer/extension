/**
 * Shared helpers for the feed-scan demo scenarios (hideMembersOnlyVideos,
 * hideOfficialArtistVideosFromHomePage, hidePlayables) and
 * hidePaidPromotionBanner. Not a feature: this module exports no scenario.
 */
import type { Page } from "@playwright/test";

import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature, type Switch } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";

import type { FeatureDemoClip } from "../types";

import { hideActionOverlay, showActionOverlay } from "../actionOverlay";
import { moveToViewportCenter, scaleFrom720 } from "../viewport";

/**
 * Content-dependent hide demos: the subject (a members-only card, an
 * official-artist card, a playables shelf, a paid-promotion overlay) is
 * only served when the feed or the video carries it. The patient scan
 * runs in `setup`, outside the 4-30 s clip; the clip itself jumps back
 * to the staged position, proves the subject really on camera, then
 * enables and lets it vanish. A feed that never carries the subject
 * fails the run with the count as the reason, recorded as a documented
 * SKIP, never a video of nothing.
 */

/** Scroll positions and video URLs staged by `setup`, consumed by `run`. */
export const stagedScroll = new Map<string, number>();
export const stagedUrl = new Map<string, string>();

type FeedScanOptions = {
	caption: string;
	configKey: Switch;
	featureKey: keyof typeof hideFeatureSelectors;
	id: string;
	/** Screens `setup` may look before declaring the feed empty. */
	setupScreens: number;
	siteKey: string;
};

/**
 * Shared shape for the three home-feed scans: `setup` scrolls until the
 * subject renders and remembers where; `run` jumps back (a fresh
 * document lost the scroll), re-finds it within a couple of screens,
 * then runs the standard hide beat.
 */
export function hideWhenPresentOnHome(options: FeedScanOptions): FeatureDemoClip {
	const { [options.featureKey]: raw } = hideFeatureSelectors;
	// The members guard `:not(:has(...))` is a stylesheet condition, not a
	// class token — the spec strips it before asserting (spec copy).
	const bodyClass = raw.bodyClass.replace(/:not\(.*?\)$/, "");
	const { selectors } = raw;
	return {
		caption: options.caption,
		id: options.id,
		pageType: "home",
		run: async (page) => {
			const staged = stagedScroll.get(options.id);
			if (staged === undefined) throw new Error(`${options.id}: setup staged no position`);
			await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });

			// Back to where the subject was, then re-find it (the fresh feed
			// can shift by a screen).
			await moveToViewportCenter(page, 6);
			const headroom = scaleFrom720(page, 400);
			await page.evaluate(({ above, y }) => window.scrollTo(0, Math.max(0, y - above)), {
				above: headroom,
				y: staged
			});
			await page.waitForTimeout(500);
			await showActionOverlay(page, "Scroll ↓");
			let found = await subjectInViewport(page, selectors);
			for (let step = 0; step < 4 && !found; step++) {
				await scrollOneScreen(page);
				found = await subjectInViewport(page, selectors);
			}
			await hideActionOverlay(page);
			if (!found) throw new Error(`${options.id}: staged subject missing from the fresh feed`);
			// Subject genuinely on camera before the enable.
			await page.waitForTimeout(1400);

			await enableFeature(page, options.configKey);
			await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
			await expectElementsHidden(page, selectors, { requireMatch: true });

			await page.waitForTimeout(3000);
		},
		setup: async (page) => {
			await navigateToPageType(page, "home");
			await moveToViewportCenter(page, 6);
			for (let screen = 0; screen <= options.setupScreens; screen++) {
				if (await subjectInViewport(page, selectors)) {
					stagedScroll.set(options.id, await page.evaluate(() => window.scrollY));
					return;
				}
				if (screen < options.setupScreens) await scrollOneScreen(page);
			}
			throw new Error(
				`${options.id}: no subject in ${options.setupScreens} home screens (feed does not carry it)`
			);
		},
		siteKey: options.siteKey
	};
}

/** One wheel step down the feed, human-paced: one screen at this clip's viewport height. */
export async function scrollOneScreen(page: Page): Promise<void> {
	await page.mouse.wheel(0, scaleFrom720(page, 720));
	await page.waitForTimeout(650);
}

/** True when any subject selector has a visible, in-viewport match (non-vacuity). */
export async function subjectInViewport(
	page: Page,
	selectors: readonly string[]
): Promise<boolean> {
	return page.evaluate(
		(list) =>
			list.some((selector) =>
				Array.from(document.querySelectorAll<HTMLElement>(selector)).some((el) => {
					const style = getComputedStyle(el);
					if (style.display === "none" || style.visibility === "hidden") return false;
					const rect = el.getBoundingClientRect();
					return (
						rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0
					);
				})
			),
		[...selectors]
	);
}
