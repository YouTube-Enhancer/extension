import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

// The patch installs `function () {}` (skipContinueWatching/index.ts); anything
// else is not this feature's handler (same observable the E2E spec asserts).
const EMPTY_FUNCTION_SOURCE = /^function\s*\w*\s*\(\s*\)\s*\{\s*\}$/;

interface YtdWatchElement extends Element {
	youthereDataChanged_: () => void;
}

async function getHandler(page: Page): Promise<null | string> {
	return await page.evaluate(() => {
		const el = document.querySelector<YtdWatchElement>("ytd-watch-grid, ytd-watch-flexy");
		return el?.youthereDataChanged_?.toString() ?? null;
	});
}

/**
 * Skip "Video is paused. Continue watching?": the feature no-ops the
 * watch element's `youthereDataChanged_` handler so YouTube's inactivity
 * prompt never renders. The infra declares the prompt itself as the
 * subject (`continueWatchingPrompt` capability): while no prompt can be
 * triggered at demo timescales the clip is BLOCKED by name, and `run`
 * (kept for the day a trigger exists) proves the handler patch on camera.
 */
export const skipContinueWatching: DemoScenario = {
	capabilities: ["continueWatchingPrompt"],
	caption: "Skip the continue-watching prompt",
	featureId: "skipContinueWatching",
	id: "skipContinueWatching",
	pageType: "watch",
	run: async (page) => {
		const original = await getHandler(page);
		if (original === null)
			throw new Error("skipContinueWatching: no youthere handler on the watch page");
		await showCaption(page, "The continue-watching prompt is skipped");
		await enableFeature(page, "skipContinueWatching.enabled");
		await expect
			.poll(
				async () => {
					const current = await getHandler(page);
					return current !== null && current !== original && EMPTY_FUNCTION_SOURCE.test(current);
				},
				{ timeout: 15_000 }
			)
			.toBe(true);
		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "skip-video-is-paused-continue-watching"
};
