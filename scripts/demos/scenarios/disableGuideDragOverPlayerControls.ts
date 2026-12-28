import type { Page } from "@playwright/test";

import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

async function closeGuide(page: Page): Promise<void> {
	if (!(await readGuideState(page)).open) return;
	const viewport = page.viewportSize() ?? { height: 450, width: 800 };
	await page.mouse.click(viewport.width - 80, 200);
	await expect.poll(async () => (await readGuideState(page)).open, { timeout: 10000 }).toBe(false);
}

/** A real press-drag beginning at the leftmost point of the timeline (the reported case). */
async function dragTimelineFromStart(
	page: Page
): Promise<{ seekingWhileHeld: boolean; timeAfter: number }> {
	const box = await page.locator(".ytp-progress-bar").boundingBox();
	if (!box) throw new Error("the progress bar has no box to drag");
	const startX = box.x + 2;
	const y = box.y + box.height / 2;
	await page.mouse.move(startX, y, { steps: 5 });
	await page.mouse.down();
	await page.mouse.move(startX + 200, y, { steps: 10 });
	await page.waitForTimeout(250);
	const seekingWhileHeld =
		(await page.evaluate(() =>
			document.querySelector("#movie_player")?.classList.contains("seeking-mode")
		)) ?? false;
	await page.mouse.up();
	await page.waitForTimeout(400);
	const timeAfter =
		(await page.evaluate(
			() => document.querySelector<HTMLVideoElement>("#movie_player video")?.currentTime
		)) ?? -1;
	return { seekingWhileHeld, timeAfter };
}

/** Parks the pointer over the timeline, stepped like a real approach (no teleport). */
async function hoverTimeline(page: Page): Promise<void> {
	const box = await page.locator(".ytp-progress-bar").boundingBox();
	if (!box) throw new Error("the progress bar has no box to hover");
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
	await page.waitForTimeout(250);
}

/**
 * The guide drawer's edge-swipe toggle (probed: `tp-yt-app-drawer#guide.swipeOpen`, whose
 * `#contentContainer` is the top hit-test element at the timeline start) and whether the
 * guide menu is open (wrapper x -240 closed / 0 open, same reads as the feature spec).
 */
async function readGuideState(page: Page): Promise<{ open: boolean; swipeOpen: boolean | null }> {
	return page.evaluate(() => {
		const drawer = document.querySelector<HTMLElement & { swipeOpen?: boolean }>(
			"tp-yt-app-drawer#guide"
		);
		const wrapperX = document.querySelector("#guide-wrapper")?.getBoundingClientRect().x ?? -240;
		return { open: wrapperX > -100, swipeOpen: drawer?.swipeOpen ?? null };
	});
}

/**
 * Scrub from the timeline start: at this record size the default-layout player sits at the
 * viewport edge, so the drawer's edge swipe covers the first pixels of the bar (probed in
 * real Chrome and in the feature spec). The control half shows the guide stealing that drag;
 * the enabled half shows the same drag scrubbing with the guide closed.
 */
export const disableGuideDragOverPlayerControls: FeatureDemo<"disableGuideDragOverPlayerControls"> =
	{
		base: {
			caption: "Scrub from the timeline start",
			id: "disableGuideDragOverPlayerControls",
			pageType: "watch",
			recordSize: { height: 450, width: 800 },
			requirements: ["autoPlay"],
			run: async (page) => {
				// Pinned off: the control half is the guide really stealing the drag.
				await disableFeature(page, "disableGuideDragOverPlayerControls.enabled");
				await showCaption(page, "Dragging the timeline start opens the guide menu");
				// Dwell so the opening narration can be read.
				await page.waitForTimeout(2000);

				await hideCaption(page);
				await hoverTimeline(page);
				await dragTimelineFromStart(page);
				// Control gate: without the feature the guide really opens on this drag.
				await expect
					.poll(async () => (await readGuideState(page)).open, { timeout: 10000 })
					.toBe(true);
				await closeGuide(page);

				await showCaption(page, "Enable it and the same drag scrubs instead");
				await enableFeature(page, "disableGuideDragOverPlayerControls.enabled");
				// Sanity gate: over the timeline the drawer reports swipeOpen false (our write).
				await hoverTimeline(page);
				await expect
					.poll(async () => (await readGuideState(page)).swipeOpen, { timeout: 15000 })
					.toBe(false);

				const timeBefore =
					(await page.evaluate(
						() => document.querySelector<HTMLVideoElement>("#movie_player video")?.currentTime
					)) ?? -1;
				const { seekingWhileHeld, timeAfter } = await dragTimelineFromStart(page);
				// The same drag now scrubs and the guide never opens.
				expect(seekingWhileHeld).toBe(true);
				expect((await readGuideState(page)).open).toBe(false);
				expect(timeAfter).toBeGreaterThan(timeBefore + 20);

				// Trailing beat: the narration needs its window past the gate.
				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "scrub-from-the-timeline-start"
		},
		featureId: "disableGuideDragOverPlayerControls"
	};
