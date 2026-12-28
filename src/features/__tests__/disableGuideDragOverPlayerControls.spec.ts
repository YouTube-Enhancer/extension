import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/disableGuideDragOverPlayerControls/index.metadata";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature, setFeatureValue } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	expect,
	test,
	verifyDefaults,
	verifyNavigationPersistence,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence,
	verifyShippedDefaults
} from "@/tests/harness";

const { id: featureId } = metadata;
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const { home, live, watch } = pageTypeRecord;

async function closeGuide(page: Page): Promise<void> {
	if (!(await isGuideOpen(page))) return;
	const viewport = page.viewportSize() ?? { height: 720, width: 1280 };
	await page.mouse.click(viewport.width - 80, 200);
	await expect.poll(async () => isGuideOpen(page), { timeout: 10000 }).toBe(false);
}

/** A real press-drag starting at the viewport's left edge, above the timeline band. */
async function dragLeftEdge(page: Page, y: number): Promise<void> {
	await page.mouse.move(8, y, { steps: 5 });
	await page.mouse.down();
	await page.mouse.move(308, y, { steps: 12 });
	await page.mouse.up();
	await page.waitForTimeout(400);
}

/**
 * A real press-drag beginning at the leftmost point of the timeline (the reporter's case),
 * reporting whether YouTube engaged a scrub while held and where playback landed after.
 */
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
	const seekingWhileHeld = await page.evaluate(() =>
		document.querySelector("#movie_player")?.classList.contains("seeking-mode")
	);
	await page.mouse.up();
	await page.waitForTimeout(400);
	const timeAfter = await page.evaluate(
		() => document.querySelector<HTMLVideoElement>("#movie_player video")?.currentTime ?? -1
	);
	return { seekingWhileHeld: seekingWhileHeld ?? false, timeAfter };
}

/** Parks the pointer over the video, well above the timeline band. */
async function hoverAboveTimeline(page: Page): Promise<void> {
	const box = await page.locator("#movie_player").boundingBox();
	if (!box) throw new Error("the player has no box to hover");
	await page.mouse.move(box.x + 24, box.y + 40, { steps: 5 });
	await page.waitForTimeout(250);
}

/** Parks the pointer over the timeline band, stepped like a real approach (no teleport). */
async function hoverTimeline(page: Page): Promise<void> {
	const box = await page.locator(".ytp-progress-bar").boundingBox();
	if (!box) throw new Error("the progress bar has no box to hover");
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
	await page.waitForTimeout(250);
}

async function isGuideOpen(page: Page): Promise<boolean> {
	return await page.evaluate(() => {
		const wrapper = document.querySelector("#guide-wrapper");
		const drawer = document.querySelector("tp-yt-app-drawer#guide");
		const wrapperX = wrapper?.getBoundingClientRect().x ?? -240;
		return (
			wrapperX > -100 || (drawer !== null && getComputedStyle(drawer).visibility === "visible")
		);
	});
}

/** The drawer's edge-swipe toggle; null when the drawer is absent from the page. */
async function readSwipeOpen(page: Page): Promise<boolean | null> {
	return await page.evaluate(() => {
		const drawer = document.querySelector<HTMLElement & { swipeOpen?: boolean }>(
			"tp-yt-app-drawer#guide"
		);
		return drawer?.swipeOpen ?? null;
	});
}

test.describe("disableGuideDragOverPlayerControls", () => {
	const assertOn = async (page: Page) => {
		await hoverTimeline(page);
		await expect.poll(async () => readSwipeOpen(page), { timeout: 15000 }).toBe(false);
	};
	const assertOff = async (page: Page) => {
		await expect.poll(async () => readSwipeOpen(page), { timeout: 15000 }).toBe(true);
	};
	const subject = { assertOff, assertOn };

	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults(featureId);
	});

	for (const pageType of testPages) {
		test(`applies nothing at its defaults on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});
		test(`persists after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, featureId, subject);
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, featureId, subject);
		});
		test(`persists after navigation on ${pageType}`, async ({ page }) => {
			await verifyNavigationPersistence(page, pageType, featureId, subject, async (navPage) => {
				await navigateToPageType(navPage, home);
				await navigateToPageType(navPage, pageType);
			});
		});
	}

	// The behavior gates. At the harness's default 1280px viewport the default-layout bar
	// starts at x=28, outside the drawer's edge zone, so the reproduction needs the narrower
	// viewport where the player sits at x=0 and the bar at x=12 (probed in real Chrome).
	test(`scrubs from the timeline start without opening the guide when enabled on ${watch}`, async ({
		page
	}) => {
		await page.setViewportSize({ height: 600, width: 800 });
		await navigateToPageType(page, watch, ["autoPlay"]);
		await closeGuide(page);
		await enableFeature(page, `${featureId}.enabled`);
		const timeBefore = await page.evaluate(
			() => document.querySelector<HTMLVideoElement>("#movie_player video")?.currentTime ?? -1
		);
		const { seekingWhileHeld, timeAfter } = await dragTimelineFromStart(page);
		expect(seekingWhileHeld, "a real scrub must be engaged for this reading to mean anything").toBe(
			true
		);
		expect(await isGuideOpen(page)).toBe(false);
		expect(timeAfter).toBeGreaterThan(timeBefore + 20);
	});

	test(`still opens the guide from the left edge above the player when enabled on ${watch}`, async ({
		page
	}) => {
		await page.setViewportSize({ height: 600, width: 800 });
		await navigateToPageType(page, watch, ["autoPlay"]);
		await closeGuide(page);
		await enableFeature(page, `${featureId}.enabled`);
		await hoverTimeline(page);
		await expect.poll(async () => readSwipeOpen(page), { timeout: 15000 }).toBe(false);
		const playerBox = await page.locator("#movie_player").boundingBox();
		if (!playerBox) throw new Error("the player has no box to drag from");
		await dragLeftEdge(page, playerBox.y + 80);
		await expect.poll(async () => isGuideOpen(page), { timeout: 10000 }).toBe(true);
		await closeGuide(page);
	});

	test(`follows the pointer and restores on disable on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch, ["autoPlay"]);
		await enableFeature(page, `${featureId}.enabled`);
		await hoverTimeline(page);
		await expect.poll(async () => readSwipeOpen(page), { timeout: 15000 }).toBe(false);
		await hoverAboveTimeline(page);
		await expect.poll(async () => readSwipeOpen(page), { timeout: 15000 }).toBe(true);
		await hoverTimeline(page);
		await expect.poll(async () => readSwipeOpen(page), { timeout: 15000 }).toBe(false);
		await disableFeature(page, `${featureId}.enabled`);
		// Parked over the timeline, the captured value must already be back.
		await expect.poll(async () => readSwipeOpen(page), { timeout: 15000 }).toBe(true);
	});

	test(`keeps bottom-left controls working when enabled on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch, ["autoPlay"]);
		await enableFeature(page, `${featureId}.enabled`);
		await hoverTimeline(page);
		const pausedBefore = await page.evaluate(
			() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? true
		);
		await page.locator("button.ytp-play-button").click();
		await expect
			.poll(
				async () =>
					page.evaluate(
						() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
					),
				{ timeout: 10000 }
			)
			.toBe(!pausedBefore);
		const settings = page.getByRole("button", { exact: true, name: "Settings" });
		await settings.click();
		await expect
			.poll(async () => settings.getAttribute("aria-expanded"), { timeout: 10000 })
			.toBe("true");
		await page.keyboard.press("Escape");
	});

	test(`scrubs from the timeline start with seekbarHeight at 60px on ${watch}`, async ({
		page
	}) => {
		await page.setViewportSize({ height: 600, width: 800 });
		await navigateToPageType(page, watch, ["autoPlay"]);
		await setFeatureValue(page, "seekbarHeight.height", 60);
		await enableFeature(page, "seekbarHeight.enabled");
		await closeGuide(page);
		await enableFeature(page, `${featureId}.enabled`);
		const { seekingWhileHeld } = await dragTimelineFromStart(page);
		expect(seekingWhileHeld).toBe(true);
		expect(await isGuideOpen(page)).toBe(false);
	});

	test(`raises no errors when the guide drawer is absent on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch, ["autoPlay"]);
		await page.evaluate(() => document.querySelector("tp-yt-app-drawer#guide")?.remove());
		await enableFeature(page, `${featureId}.enabled`);
		await hoverTimeline(page);
		// The harness error watcher fails the test on any extension error; reaching the player
		// controls proves the handlers tolerated the missing drawer.
		await expect(page.locator("button.ytp-play-button")).toBeVisible();
		// YouTube may re-stamp the drawer after removal; either way the handlers must tolerate it.
		expect([false, null, true]).toContain(await readSwipeOpen(page));
	});

	test(`raises no errors on a non-target page`, async ({ page }) => {
		await verifyNonTargetSilence(page, nonTargetPage!, featureId, subject);
	});

	// Guard against the metadata-derived battery silently losing a page: live must stay named.
	test(`applies on ${live}`, async ({ page }) => {
		await navigateToPageType(page, live);
		await enableFeature(page, `${featureId}.enabled`);
		await assertOn(page);
	});
});
