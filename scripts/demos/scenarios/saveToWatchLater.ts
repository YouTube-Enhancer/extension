import { enableFeature } from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import {
	readActionsRowIcon,
	settleActionsRowIcon,
	WATCH_LATER_ACTIONS_ROW_BUTTON_SELECTOR,
	WATCH_LATER_SAVED_ICON
} from "@/src/utils/_tests/watchLater";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/** The feature's own snackbar texts (spec's locale keys). */
const SAVED_TOAST_TEXT = localeText(
	"pages.content.features.saveToWatchLaterButton.extras.savedVideo"
);
const REMOVED_TOAST_TEXT = localeText(
	"pages.content.features.saveToWatchLaterButton.extras.removedVideo"
);

const BUTTON = `${WATCH_LATER_ACTIONS_ROW_BUTTON_SELECTOR} button`;

async function expectToast(
	page: Parameters<typeof settleActionsRowIcon>[0],
	text: string
): Promise<void> {
	await expect(page.locator("snackbar-view-model").filter({ hasText: text }).first()).toBeVisible({
		timeout: 10_000
	});
}

/** Hovers the actions-row button with the real pointer so the icon swap reads on camera. */
async function hoverActionsRowButton(
	page: Parameters<typeof settleActionsRowIcon>[0]
): Promise<void> {
	const button = page.locator(BUTTON).first();
	const box = await button.boundingBox();
	if (!box) throw new Error("Watch Later actions-row button has no bounding box");
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
}

/**
 * Save to Watch Later: click the feature's
 * actions-row button twice and land back where the account started —
 * whichever state the video was already in decides the order, so BOTH
 * snackbars appear (save carries a thumbnail, removal is text-only) and the
 * icon settles back to its starting state. Solo by design: account writes,
 * never batched. requiresAuth gates the run on the profile.
 */
export const saveToWatchLater: DemoScenario = {
	caption: "Save to Watch Later",
	featureId: "saveToWatchLaterButton",
	id: "saveToWatchLater",
	pageType: "watch",
	requiresAuth: true,
	run: async (page) => {
		await enableFeature(page, "saveToWatchLaterButton.enabled");
		// Narrates the round trip while the button and both toasts land.
		await showCaption(page, "Saving to Watch Later, then removing it");
		// Dwell: the round trip below is all fast gates, so the caption
		// needs a fixed beat of its own.
		await page.waitForTimeout(2000);

		await expect(page.locator(BUTTON).first()).toBeAttached({ timeout: 15_000 });
		// Current membership, settled — decides which direction the round
		// trip runs so the account always ends where it began.
		const startingIcon = await settleActionsRowIcon(page);
		const startWithSave = startingIcon !== WATCH_LATER_SAVED_ICON;

		// Caption off before the pointer works the actions row.
		await hideCaption(page);
		await hoverActionsRowButton(page);
		await page.locator(BUTTON).first().click();
		await expectToast(page, startWithSave ? SAVED_TOAST_TEXT : REMOVED_TOAST_TEXT);
		// Dwell on the toast so it reads before the next click supersedes it.
		await page.waitForTimeout(2000);

		await hoverActionsRowButton(page);
		await page.locator(BUTTON).first().click();
		await expectToast(page, startWithSave ? REMOVED_TOAST_TEXT : SAVED_TOAST_TEXT);
		// Dwell on the second toast too, instead of racing to the icon gate.
		await page.waitForTimeout(2000);

		// Round-trip proof: the icon is back where it started.
		await expect.poll(() => readActionsRowIcon(page), { timeout: 15_000 }).toBe(startingIcon);

		// Closing beat over the existing trailing wait.
		await showCaption(page, "The row is gone from Watch Later");
		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	siteKey: "enable-save-to-watch-later-button"
};
