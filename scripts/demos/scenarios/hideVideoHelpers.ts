/**
 * Shared helpers for the hide-* video demos (hideAutoplayButton,
 * hideFullscreenButton, hideNextButton, hideVideoDuration,
 * hideTranslateComment, hideScrollBar). Not a feature: this module
 * exports no scenario.
 */
import type { Page } from "@playwright/test";

import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature, type Switch } from "@/src/utils/_tests/features";

import type { DemoScenario, FeatureDemoClip } from "../types";

type HideFeatureOptions = {
	caption: string;
	/** Bring comment threads into view first (the subject lives in a row). */
	comments?: boolean;
	configKey: Switch;
	/** Keep the control bar up (the subject lives in it). */
	controls?: boolean;
	featureId: keyof typeof hideFeatureSelectors;
	id: string;
	pageType: DemoScenario["pageType"];
	siteKey: string;
};

/**
 * The hide-* demos are videos, not stills (maintainer direction): a
 * screenshot of an absence proves nothing — the viewer has to SEE the
 * subject present, the feature enable, and it vanish. Shared shape:
 * non-vacuity before (the subject must really be on screen), the spec's
 * body class + hide selectors after, then a beat so the absence reads.
 */
export function hideFeatureVideo(options: HideFeatureOptions): FeatureDemoClip {
	const { [options.featureId]: feature } = hideFeatureSelectors;
	const { bodyClass, selectors } = feature;
	return {
		caption: options.caption,
		id: options.id,
		pageType: options.pageType,
		run: async (page: Page) => {
			await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });
			if (options.comments) {
				await page.locator("#comments").scrollIntoViewIfNeeded();
				await page.waitForTimeout(1500);
			}
			if (options.controls) await showControls(page);
			// Non-vacuity: the subject is on screen BEFORE the enable.
			await expectElementsNotHidden(page, selectors);
			await page.waitForTimeout(1400);

			await enableFeature(page, options.configKey);
			await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
			await expectElementsHidden(page, selectors);

			if (options.controls) {
				// Keep the bar up through the beat (a resting pointer can age out).
				await showControls(page);
			}
			await page.waitForTimeout(3200);
		},
		siteKey: options.siteKey
	};
}

/**
 * Keeps the control bar on camera: hover the chrome itself (a pointer
 * resting mid-video lets the bar fade — probed: center = opacity0,
 * the bottom strip = opacity1), with a wiggle so the move registers.
 */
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
