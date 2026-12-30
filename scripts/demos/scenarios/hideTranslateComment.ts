import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden
} from "@/src/utils/_tests/assertions";
import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

export const hideTranslateComment: DemoScenario = {
	caption: "Hide translate comment button",
	featureId: "hideTranslateComment",
	id: "hideTranslate",
	pageType: "watch",
	run: async (page) => {
		const { hideTranslateComment: feature } = hideFeatureSelectors;
		const { bodyClass, selectors } = feature;
		await expectBodyWithoutClass(page, bodyClass, { timeout: 10_000 });

		// YouTube only renders translate buttons for comments written in
		// another language, and the watch fixture's top comments are all
		// English (the injected fixture element gets wiped by the custom
		// element's upgrade — probed), so stage on a Japanese video:
		// search → first long-form result, whose pinned top comment carries
		// a visible natural button (probed row 0).
		// Direct to the probed video (the search round-trip cost ~4 s of
		// the clip): its pinned top comment is Japanese, so YouTube
		// renders the natural translate button on row 0 (probed).
		await page.goto("https://www.youtube.com/watch?v=6ZfpoqjH8Pg", {
			timeout: 60_000,
			waitUntil: "domcontentloaded"
		});
		// Comments lazy-load on scroll: the scroll triggers the fetch, the
		// wait catches the rows (a DOM wait alone times out — probed).
		await page
			.locator("#comments")
			.scrollIntoViewIfNeeded()
			.catch(() => undefined);
		await page
			.waitForSelector("#comments ytd-comment-view-model", { timeout: 10_000 })
			.catch(() => undefined);
		await page.waitForTimeout(400);

		// Narration: why this video (its top comment renders a button).
		await showCaption(page, "This Japanese video's top comment shows a translate button");

		// Find a row whose translate button is genuinely visible.
		const rows = page.locator("ytd-comment-view-model");
		const scan = Math.min(await rows.count(), 6);
		let target = page.locator("ytd-comment-view-model").first();
		let found = false;
		for (let index = 0; index < scan; index++) {
			const row = rows.nth(index);
			await row.hover({ force: true }).catch(() => undefined);
			const button = row.locator(".translate-button");
			if ((await button.count()) > 0 && (await button.isVisible().catch(() => false))) {
				target = row;
				found = true;
				break;
			}
		}
		if (!found) throw new Error("no visible translate button in the first comment rows");
		const button = target.locator(".translate-button");
		await expect(button).toBeVisible({ timeout: 5_000 });
		// Bring the button itself into the viewport, then park the real
		// pointer on the button (not the row center) so the hover state
		// persists and the button's exit happens under the cursor.
		await button.scrollIntoViewIfNeeded().catch(() => undefined);
		await expect(button).toBeVisible({ timeout: 5_000 });
		const box = await button.boundingBox();
		if (!box) throw new Error("translate button has no bounding box");
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await page.waitForTimeout(2000);

		// The enable is the visible change; narration rides through it.
		await showCaption(page, "Turning it on removes the translate button");
		// Dwell: the enable and its gates run fast, so the caption needs a
		// fixed beat of its own before the next caption takes over.
		await page.waitForTimeout(2000);
		await enableFeature(page, "hideTranslateComment.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15_000 });
		await expectElementsHidden(page, selectors, { requireMatch: true });
		// The pointer stays where the button was (hovering the row again
		// would pull the cursor off the spot the viewer should watch).
		// The payoff beat: the row without its button.
		await showCaption(page, "The comment row shows no translate button");
		await page.waitForTimeout(2400);
		await hideCaption(page);
	},
	siteKey: "hide-translate-comment-button"
};
