import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

/** The localized masked-title string the feature writes over blocked cards. */
const MASKED_TITLE = localeText("pages.content.features.keywordBlocklist.messages.maskedTitle");

/**
 * Keyword blocklist: one broad keyword ("the" appears in
 * most titles) masks a visible selection of home cards. The gate is the
 * masked title appearing on camera — no matching card means no masked card,
 * so an empty feed fails by name rather than recording a no-op.
 */
export const keywordBlocklist: DemoScenario = {
	caption: "Keyword blocklist",
	featureId: "keywordBlocklist",
	id: "keywordBlocklist",
	pageType: "home",
	run: async (page) => {
		// Narration: the feed before the blocklist applies.
		await showCaption(page, "Nothing is masked in the home feed yet");
		await moveToViewportCenter(page);
		await page.waitForTimeout(2000);

		// The keyword write is where the mask appears; narrate through it.
		await showCaption(page, 'Keyword "the" masks matching home cards');
		// Dwell: the write and its gate run fast, so the caption needs a
		// fixed beat of its own before the next caption takes over.
		await page.waitForTimeout(2000);
		await setOption(page, "keywordBlocklist.keywords", "the");
		await enableFeature(page, "keywordBlocklist.enabled");

		await expect
			.poll(() => page.getByText(MASKED_TITLE, { exact: true }).count(), { timeout: 15_000 })
			.toBeGreaterThan(0);

		// The mask is on camera through the trailing beat.
		await showCaption(page, "Blocked titles are masked across the feed");
		// Trailing beat: pad past the 4 s floor (the gate resolves fast).
		await page.waitForTimeout(3400);
		await hideCaption(page);
	},
	siteKey: "enable-keyword-blocklist"
};
