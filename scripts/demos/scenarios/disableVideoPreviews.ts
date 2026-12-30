import type { Page } from "@playwright/test";

import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Stated directly rather than read from __generated__/hideFeatureSelectors: that generator only
 * picks up directories prefixed "hide", and this feature is named for what it disables. Both
 * selectors mirror index.css (disableVideoPreviews spec).
 */
const previewContainerSelector = "#video-preview";

type PreviewState = {
	/** Computed display of the browse overlay; null when the host is absent. */
	containerDisplay: null | string;
	/** How many of the overlay's videos are currently playing. */
	playingVideos: number;
};

/**
 * Holds the hover for the whole window and re-reads the overlay each pass: a
 * single sample could land before YouTube's ~1 s activation ever ran, which is
 * exactly the silence the feature has to prove.
 */
async function expectNoPreviewPlaying(page: Page, durationMs: number): Promise<void> {
	const end = Date.now() + durationMs;
	do {
		const state = await readPreviewState(page);
		expect(state.containerDisplay, "the preview overlay must stay hidden").toBe("none");
		expect(state.playingVideos, "no preview video may play").toBe(0);
		await page.waitForTimeout(500);
	} while (Date.now() < end);
}

/**
 * Rests the pointer on a home feed card's thumbnail - the hover that starts a
 * preview (probed: activation within ~1 s of the move). The card must be
 * visible so the coordinates land inside the viewport. Mirrors the spec's
 * hover helper; the index picks which card the pointer enters.
 */
async function hoverHomeCard(page: Page, index: number): Promise<void> {
	const card = page.locator("ytd-rich-item-renderer").nth(index);
	await card.waitFor({ state: "visible", timeout: 15000 });
	const box = await card.boundingBox();
	if (!box) throw new Error("home feed rendered no card to hover");
	await page.mouse.move(box.x + box.width / 2, box.y + Math.min(80, box.height / 2), { steps: 5 });
}

/**
 * The preview overlay's visibility plus how many of its videos are playing -
 * the two halves of the effect: the container hidden (CSS) and nothing playing
 * (the `play` pause). Selector and reads are the spec's.
 */
async function readPreviewState(page: Page): Promise<PreviewState> {
	return page.evaluate((containerSelector) => {
		const container = document.querySelector(containerSelector);
		const videos = container ? Array.from(container.querySelectorAll("video")) : [];
		return {
			containerDisplay: container ? getComputedStyle(container).display : null,
			playingVideos: videos.filter((video) => !video.paused).length
		};
	}, previewContainerSelector);
}

/**
 * Disable video previews: hovering a home thumbnail starts a muted preview,
 * the feature blocks it. The control half comes first (a preview really plays
 * with the feature off), so the silence after the enable means something; the
 * second hover is a fresh card, because the global preview host starts over
 * for a new pointer entry.
 */
export const disableVideoPreviews: DemoScenario = {
	caption: "Disable video previews",
	featureId: "disableVideoPreviews",
	id: "disableVideoPreviews",
	pageType: "home",
	run: async (page) => {
		// Pinned off: the control half is the preview really playing.
		await disableFeature(page, "disableVideoPreviews.enabled");
		await showCaption(page, "Hovering a home thumbnail starts a muted preview");
		// Dwell so the opening narration can be read before the hover.
		await page.waitForTimeout(2000);

		await hoverHomeCard(page, 0);
		// Control gate: without the feature the preview really plays, so the
		// silence after the enable is the feature and not a dead feed.
		await expect
			.poll(() => readPreviewState(page).then((state) => state.playingVideos), {
				timeout: 15000
			})
			.toBeGreaterThan(0);
		await expect(page.locator(previewContainerSelector)).not.toHaveCSS("display", "none");
		// Hold on this card so the playing preview registers on camera before
		// the caption switches and the feature turns on.
		await page.waitForTimeout(2500);

		await showCaption(page, "The feature blocks the preview before it starts");
		await enableFeature(page, "disableVideoPreviews.enabled");
		// A fresh card, a fresh hover: the pointer entry is what restarts the host.
		await hoverHomeCard(page, 1);

		// Sanity gate: held well past the ~1 s activation the control proved,
		// nothing may play and the overlay may never show.
		await expectNoPreviewPlaying(page, 3000);

		// Trailing beat: the narration needs its window past the gate.
		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	siteKey: "disable-video-previews"
};
