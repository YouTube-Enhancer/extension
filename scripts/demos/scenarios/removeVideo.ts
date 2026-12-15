import {
	PLAYLIST_ITEM_SELECTOR,
	REMOVE_BUTTON_CLASS
} from "@/src/features/playlistManagementButtons/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import { navigateToPage, waitForExtensionReady } from "@/src/utils/_tests/navigation";
import { WATCH_LATER_ACTIONS_ROW_BUTTON_SELECTOR } from "@/src/utils/_tests/watchLater";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

const WL_URL = "https://www.youtube.com/playlist?list=WL";
const REMOVE = `.${REMOVE_BUTTON_CLASS}`;
const SAVED_TOAST_TEXT = localeText(
	"pages.content.features.saveToWatchLaterButton.extras.savedVideo"
);

/**
 * Remove video from playlist: on the
 * Watch Later fixture, the first row's remove button is pressed with a real
 * pointer (row disappears — gate), then the video is re-saved from its own
 * watch page through the save-to-watch-later button (both features enabled
 * together — the re-add IS the round trip), and the row must be back after
 * returning to the playlist. Solo by design: account writes.
 */
export const removeVideo: DemoScenario = {
	caption: "Remove video from playlist",
	featureId: "playlistManagementButtons",
	id: "removeVideo",
	pageType: "playlist",
	requirements: ["playlistChipBar"],
	requiresAuth: true,
	run: async (page) => {
		await showCaption(page, "A remove button is added to each playlist row");
		await enableFeature(page, "playlistManagementButtons.removeButton.enabled");
		await enableFeature(page, "saveToWatchLaterButton.enabled");
		await page.waitForTimeout(2000);

		const hasItem = (id: string) =>
			page.evaluate(
				({ itemSel, target }) =>
					Array.from(document.querySelectorAll(itemSel)).some((element) => {
						const anchor = element.querySelector<HTMLAnchorElement>('a[href*="watch?v="]');
						return (
							!!anchor && new URL(anchor.href, location.origin).searchParams.get("v") === target
						);
					}),
				{ itemSel: PLAYLIST_ITEM_SELECTOR, target: id }
			);

		const firstId = await page.evaluate((itemSel) => {
			const [item] = document.querySelectorAll(itemSel);
			const anchor = item?.querySelector<HTMLAnchorElement>('a[href*="watch?v="]');
			return anchor ? new URL(anchor.href, location.origin).searchParams.get("v") : null;
		}, PLAYLIST_ITEM_SELECTOR);
		if (!firstId) throw new Error("no removable item in the playlist");

		const row = page.locator(PLAYLIST_ITEM_SELECTOR).first();
		await row.scrollIntoViewIfNeeded();
		const rowBox = await row.boundingBox();
		if (!rowBox) throw new Error("row has no bounding box");
		await page.mouse.move(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2, { steps: 8 });
		const remove = row.locator(REMOVE);
		await expect(remove).toBeVisible({ timeout: 10_000 });
		const removeBox = await remove.boundingBox();
		if (!removeBox) throw new Error("remove button has no bounding box");
		await page.mouse.move(removeBox.x + removeBox.width / 2, removeBox.y + removeBox.height / 2, {
			steps: 6
		});
		await showCaption(page, "Pressing remove takes the row out");
		await page.waitForTimeout(1900);
		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();

		// Gate 1: the row is gone.
		await expect.poll(() => hasItem(firstId), { timeout: 10_000 }).toBe(false);
		await hideCaption(page);

		// Round trip: re-save it from its own watch page.
		await navigateToPage(page, `https://www.youtube.com/watch?v=${firstId}`);
		await waitForExtensionReady(page);
		await showCaption(page, "Re-saved from the video's own watch page");
		const saveButton = page.locator(`${WATCH_LATER_ACTIONS_ROW_BUTTON_SELECTOR} button`).first();
		await expect(saveButton).toBeAttached({ timeout: 15_000 });
		await saveButton.click();
		await expect(
			page.locator("snackbar-view-model").filter({ hasText: SAVED_TOAST_TEXT }).first()
		).toBeVisible({ timeout: 10_000 });
		// Dwell: the toast gate alone can pass in milliseconds, and the next
		// navigation destroys the caption.
		await page.waitForTimeout(2000);

		await navigateToPage(page, WL_URL);
		await waitForExtensionReady(page);
		await showCaption(page, "The row is back in Watch Later");

		// Gate 2: the row is back — the playlist is where it started.
		await expect.poll(() => hasItem(firstId), { timeout: 15_000 }).toBe(true);

		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	siteKey: "remove-video-button"
};
