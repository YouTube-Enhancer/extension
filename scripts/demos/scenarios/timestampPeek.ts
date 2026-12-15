import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

const OVERLAY = "#yte-timestamp-peek-overlay";
const PLACEHOLDER = "#yte-timestamp-peek-placeholder";

/** The spec's expand: the description has to be open before its timestamps exist. */
async function expandDescription(page: Page): Promise<void> {
	await page.evaluate(() => {
		const moreButton = document.querySelector<HTMLElement>(
			"ytd-video-description-expander #expand, ytd-video-secondary-info-renderer #more, tp-yt-paper-button#more, .ytd-video-secondary-info-renderer #more"
		);
		if (moreButton) moreButton.click();
	});
}

/**
 * Timestamp preview: the `timestamps` fixture carries
 * real description timestamps; hovering one makes the feature lift the
 * live video into a preview overlay at that position. Gate = the
 * spec's three-part overlay check (overlay visible, the real video moved
 * into it, the placeholder holding the player's spot).
 */
export const timestampPeek: DemoScenario = {
	caption: "Timestamp preview on hover",
	featureId: "timestampPeek",
	id: "timestampPeek",
	pageType: "watch",
	requirements: ["timestamps"],
	run: async (page) => {
		// Config beat: what hovering a timestamp will do.
		await showCaption(page, "Hover a timestamp and the video previews there");
		await enableFeature(page, "timestampPeek.enabled");
		await expandDescription(page);

		const videoId = new URL(page.url()).searchParams.get("v");
		if (!videoId) throw new Error("watch page carries no video id");
		// The feature only adopts timestamps pointing at the current video
		// (utils.ts), so the selector is scoped exactly like the spec's.
		const link = page
			.locator(
				`#description-inline-expander yt-attributed-string a[href^='/watch?v=${videoId}'][href*='&t=']`
			)
			.first();
		await expect(link).toBeAttached({ timeout: 15_000 });
		await link.scrollIntoViewIfNeeded();
		await page.waitForTimeout(2000);

		// Caption off: the hover target may land low in the viewport.
		await hideCaption(page);
		await link.hover({ force: true });
		// Narrate the overlay as it lifts into view.
		await showCaption(page, "The video lifts into a floating preview");
		await expect(page.locator(OVERLAY)).toBeVisible({ timeout: 10_000 });
		await expect(page.locator(`${OVERLAY} video.html5-main-video`)).toBeAttached({
			timeout: 10_000
		});
		await expect(page.locator(PLACEHOLDER)).toBeAttached({ timeout: 10_000 });
		// The floating preview is the payoff; hold it on camera.
		await page.waitForTimeout(2400);
		await hideCaption(page);
	},
	siteKey: "timestamp-preview"
};
