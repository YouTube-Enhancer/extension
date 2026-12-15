import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

const {
	hideLiveStreamChat: { bodyClass, selectors }
} = hideFeatureSelectors;

/**
 * Hide live stream chat: the suite's own live hunt (walk the fixture
 * channel's live-badged videos, open one) runs inside the driver's
 * navigation — outside the clip — so the demo lands on a real on-air
 * stream. The chat dock must be loaded and visible first (the pre-gate
 * polls for it), then the feature drops the whole frame on camera.
 * Fails by name when no stream is on air.
 */
export const hideLiveStreamChat: FeatureDemo<"hideLiveStreamChat"> = {
	base: {
		caption: "Hide live stream chat",
		id: "hideLiveStreamChat",
		pageType: "live",
		run: async (page) => {
			await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });
			// The chat iframe loads a beat after the stream page; demand it
			// really on camera before the enable.
			const chat = page.locator(selectors[0]);
			await expect(chat).toBeVisible({ timeout: 20_000 });
			await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
			await showCaption(page, "The live chat dock is visible");
			// The clip sits near its ceiling, so the two beats split the fixed
			// dwell evenly: 2000 ms each, with the run's total unchanged.
			await page.waitForTimeout(2000);

			await enableFeature(page, "hideLiveStreamChat.enabled");
			await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
			await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
			// The dock dropped on camera; the caption swaps to the after-state.
			await showCaption(page, "Chat dock disappears from the stream page");

			await page.waitForTimeout(2000);
			await hideCaption(page);
		},
		siteKey: "hide-live-stream-chat"
	},
	featureId: "hideLiveStreamChat",
	settings: {
		/**
		 * When to hide the chat: mode `always` (default) keeps the chat gone
		 * everywhere; switching to `fullscreen` drops the hide outside fullscreen
		 * — the chat dock REAPPEARS live on camera (the spec's own proof), and
		 * the mode toggle is the visible difference the base demo never showed.
		 * Needs an on-air stream (the suite's hunt runs in the driver's
		 * navigation).
		 */
		"hideLiveStreamChat.mode": {
			caption: "Hide chat only in fullscreen",
			id: "whenToHide",
			pageType: "live",
			run: async (page) => {
				await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });
				const chat = page.locator(selectors[0]);
				await expect(chat).toBeVisible({ timeout: 20_000 });

				// Always-mode: the chat is gone.
				await showCaption(page, "Set to always, so the chat dock gets hidden");
				await enableFeature(page, "hideLiveStreamChat.enabled");
				await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
				await expectElementsHidden(page, selectors, { mode: "any", requireMatch: true });
				await page.waitForTimeout(2000);
				await hideCaption(page);

				// Fullscreen-mode outside fullscreen: the hide lifts and the dock returns.
				await showCaption(page, "Set to fullscreen only, and the chat dock comes back");
				await setOption(page, "hideLiveStreamChat.mode", "fullscreen");
				await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });
				await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });

				await page.waitForTimeout(2400);
				await hideCaption(page);
			},
			siteKey: "when-to-hide"
		}
	}
};
