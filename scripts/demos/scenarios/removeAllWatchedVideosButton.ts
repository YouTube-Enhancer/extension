import {
	PLAYLIST_ITEM_SELECTOR,
	REMOVE_ALL_BUTTON_ID
} from "@/src/features/playlistManagementButtons/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import { navigateToPage, waitForExtensionReady } from "@/src/utils/_tests/navigation";
import { watchToTheEnd } from "@/src/utils/_tests/watchLater";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

const WATCH_LATER_URL = "https://www.youtube.com/playlist?list=WL";

/**
 * Remove all watched videos button: the button only exists in the chip
 * bar of Watch Later (the sole playlist page that still renders one),
 * and only once the list holds a fully watched item. That makes this an
 * auth-profile demo: it needs the signed-in Watch Later, recorded
 * locally with the auth profile, never in CI.
 */
export const removeAllWatchedVideosButton: DemoScenario = {
	caption: "Remove all watched videos button",
	featureId: "playlistManagementButtons",
	id: "removeAllWatchedVideosButton",
	pageType: "playlist",
	requirements: ["playlistChipBar"],
	requiresAuth: true,
	run: async (page) => {
		await showCaption(page, "The header shows no remove-all button yet");
		await moveToViewportCenter(page);
		await page.waitForTimeout(2000);

		await enableFeature(page, "playlistManagementButtons.removeAllButton.enabled");
		await showCaption(page, "A remove-all button appears in the header");

		const button = page.locator(`#${REMOVE_ALL_BUTTON_ID}`);
		await expect(button).toBeVisible({ timeout: 15_000 });
		await expect
			.poll(async () => (await button.textContent())?.trim().length ?? 0, { timeout: 10_000 })
			.toBeGreaterThan(0);

		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	setup: async (page) => {
		// The button only renders once the list holds a fully watched item:
		// watch the top Watch Later row to the end (the markUnwatched staging
		// pattern), outside the clip. Falls back down the first rows when a
		// candidate refuses to stage; fails by name when none will.
		await navigateToPage(page, WATCH_LATER_URL);
		await waitForExtensionReady(page);
		await expect(page.locator(PLAYLIST_ITEM_SELECTOR).first()).toBeVisible({ timeout: 30_000 });
		const candidates = await page.evaluate((itemSel) => {
			return Array.from(document.querySelectorAll(itemSel))
				.map((item) => {
					const anchor = item.querySelector<HTMLAnchorElement>('a[href*="watch?v="]');
					return anchor ? new URL(anchor.href, location.origin).searchParams.get("v") : null;
				})
				.filter((id): id is string => id !== null);
		}, PLAYLIST_ITEM_SELECTOR);
		const failures: string[] = [];
		for (const [index, id] of candidates.slice(0, 3).entries()) {
			try {
				await navigateToPage(page, `https://www.youtube.com/watch?v=${id}`);
				await waitForExtensionReady(page);
				await watchToTheEnd(page, id, { timeout: index === 0 ? 180_000 : 90_000 });
				return;
			} catch (error) {
				failures.push(`${id}: ${error instanceof Error ? error.message : String(error)}`);
			}
		}
		throw new Error(
			`removeAllWatchedVideosButton setup: no Watch Later row staged to the end (${failures.join("; ")})`
		);
	},
	siteKey: "remove-all-watched-videos-button"
};
