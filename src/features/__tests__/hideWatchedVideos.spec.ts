import type { Page } from "@playwright/test";

import type { PageType } from "@/src/features/_registry/types";

import { HIDDEN_ATTRIBUTE } from "@/src/features/hideWatchedVideos/constants";
import { expectToStay } from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature, setFeatureValue } from "@/src/utils/_tests/features";
import { installFixtureHTML } from "@/src/utils/_tests/fixtureHtml";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { expect, test } from "@/tests/harness";

const { channel_videos, search, watch } = pageTypeRecord;

/**
 * One fixture per markup family the feature targets, both staged on the watch page: home and
 * subscriptions need a signed-in session in automation, so their rich-item and lockup cards are
 * injected into the watch fixture instead. Search and channel pages are deliberately excluded
 * from the feature (watched videos must stay findable there) and covered by the exclusion
 * tests at the end of the staging loop.
 */
const stagingPages: readonly { pageType: PageType; tag: string }[] = [
	{ pageType: watch, tag: "ytd-rich-item-renderer" },
	{ pageType: watch, tag: "yt-lockup-view-model" }
];

type CardOptions = {
	/** Bar markup family: the legacy renderer's `#progress`, or the lockup view-model segment Home uses. */
	barStyle?: "legacy" | "lockup";
	id: string;
	percent: null | number;
	tag: string;
	title: string;
	videoId?: string;
};

/** Waits until the card reads hidden (marked and display:none) or visible, whichever `hidden` asks for. */
async function expectCardState(
	page: Page,
	id: string,
	hidden: boolean
): Promise<{ display: string; hidden: boolean }> {
	await expect
		.poll(async () => (await readCard(page, id)).hidden, { timeout: 15_000 })
		.toBe(hidden);
	const card = await readCard(page, id);
	// A visible card keeps whatever display its own stylesheet gives the container tag; the
	// assertion is only that the feature's display:none is (or is not) in effect.
	if (hidden) expect(card.display).toBe("none");
	else expect(card.display).not.toBe("none");
	return card;
}

/**
 * Adds a video card of the given container tag carrying a thumbnail progress bar at `percent`
 * (no bar when null). YouTube's custom elements stamp their own template the moment they are
 * connected and drop whatever was parsed into them before, so the markup only goes in once the
 * element is upgraded, the same staging the keywordBlocklist spec uses.
 */
async function injectCard(
	page: Page,
	{ barStyle = "legacy", id, percent, tag, title, videoId = "epUk3T2Kfno" }: CardOptions
): Promise<void> {
	await installFixtureHTML(page);
	const progressBar =
		percent === null
			? ""
			: barStyle === "lockup"
				? `<yt-thumbnail-overlay-progress-bar-view-model class="ytThumbnailOverlayProgressBarHost ytThumbnailOverlayProgressBarHostLarge">` +
					`<div class="ytThumbnailOverlayProgressBarHostWatchedProgressBar ytThumbnailOverlayProgressBarHostUseLegacyBar">` +
					`<div class="ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment" style="width: ${percent}%;"></div>` +
					`</div></yt-thumbnail-overlay-progress-bar-view-model>`
				: `<ytd-thumbnail-overlay-progress-bar-renderer style="position: absolute; left: 0; right: 0; bottom: 0;">` +
					`<div id="progress" style="width: ${percent}%;"></div>` +
					`</ytd-thumbnail-overlay-progress-bar-renderer>`;
	await page.evaluate(
		({ html, id, tag }) => {
			const element = document.createElement(tag);
			element.id = id;
			document.body.appendChild(element);
			setFixtureHTML(element, html);
		},
		{
			html:
				`<div style="position: relative; width: 320px; height: 180px;">${progressBar}</div>` +
				`<a id="video-title" href="/watch?v=${videoId}">${title}</a>`,
			id,
			tag
		}
	);
}

/** Whether the card carries the feature's hidden mark and renders as display:none. */
async function readCard(page: Page, id: string): Promise<{ display: string; hidden: boolean }> {
	return page.evaluate(
		({ hiddenAttribute, id }) => {
			const card = document.getElementById(id);
			if (!card) return { display: "<missing>", hidden: false };
			return {
				display: getComputedStyle(card).display,
				hidden: card.hasAttribute(hiddenAttribute)
			};
		},
		{ hiddenAttribute: HIDDEN_ATTRIBUTE, id }
	);
}

/** Scrolls a card into the viewport so the visibility observer registers it as shown. */
async function scrollCardIntoView(page: Page, id: string): Promise<void> {
	await page.locator(`#${id}`).scrollIntoViewIfNeeded();
	await page.waitForTimeout(1200);
}

/** Rewrites a card's progress bar width in place, the way YouTube does when a bar finishes rendering. */
async function setCardPercent(page: Page, id: string, percent: number): Promise<void> {
	await page.evaluate(
		({ id, percent }) => {
			const bar = document
				.getElementById(id)
				?.querySelector<HTMLElement>("ytd-thumbnail-overlay-progress-bar-renderer #progress");
			if (!bar) throw new Error(`no progress bar on card ${id}`);
			bar.style.width = `${percent}%`;
		},
		{ id, percent }
	);
}

test.describe("hideWatchedVideos", () => {
	for (const { pageType, tag } of stagingPages) {
		test(`hides cards at or above the default threshold and leaves the rest visible on ${pageType} (${tag})`, async ({
			page
		}) => {
			await navigateToPageType(page, pageType);
			await injectCard(page, {
				id: "yte-test-watched-finished",
				percent: 97,
				tag,
				title: "Finished video card"
			});
			await injectCard(page, {
				id: "yte-test-watched-partial",
				percent: 50,
				tag,
				title: "Half watched video card"
			});
			await injectCard(page, {
				id: "yte-test-watched-unwatched",
				percent: null,
				tag,
				title: "Unwatched video card"
			});
			await enableFeature(page, "hideWatchedVideos.enabled");
			// The default threshold is 95: the finished card is hidden, the partially watched
			// card the user may still mean to resume and the card with no bar stay visible.
			await expectCardState(page, "yte-test-watched-finished", true);
			await expectCardState(page, "yte-test-watched-partial", false);
			await expectCardState(page, "yte-test-watched-unwatched", false);
		});

		test(`follows the threshold while enabled on ${pageType} (${tag})`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await injectCard(page, {
				id: "yte-test-threshold-high",
				percent: 97,
				tag,
				title: "Almost finished card"
			});
			await injectCard(page, {
				id: "yte-test-threshold-low",
				percent: 50,
				tag,
				title: "Half watched card"
			});
			await setFeatureValue(page, "hideWatchedVideos.minWatchedPercent", 97);
			await enableFeature(page, "hideWatchedVideos.enabled");
			// At the threshold the card hides (>=), below it the card stays.
			await expectCardState(page, "yte-test-threshold-high", true);
			await expectCardState(page, "yte-test-threshold-low", false);
			// Lowering the threshold to exactly the partial card's percent hides it too, live
			// through onConfigChange with no navigation or reload.
			await setFeatureValue(page, "hideWatchedVideos.minWatchedPercent", 50);
			await expectCardState(page, "yte-test-threshold-low", true);
			// Raising it above both cards brings them back.
			await setFeatureValue(page, "hideWatchedVideos.minWatchedPercent", 98);
			await expectCardState(page, "yte-test-threshold-high", false);
			await expectCardState(page, "yte-test-threshold-low", false);
		});

		test(`leaves cards alone while disabled and restores them on disable on ${pageType} (${tag})`, async ({
			page
		}) => {
			await navigateToPageType(page, pageType);
			await injectCard(page, {
				id: "yte-test-disabled-card",
				percent: 100,
				tag,
				title: "Fully watched card"
			});
			// Disabled, even a 100% card is untouched, whatever the threshold says.
			await setFeatureValue(page, "hideWatchedVideos.minWatchedPercent", 1);
			await expectToStay(
				() => readCard(page, "yte-test-disabled-card"),
				{
					display: expect.any(String),
					hidden: false
				},
				{ durationMs: 2000, page }
			);
			await enableFeature(page, "hideWatchedVideos.enabled");
			await expectCardState(page, "yte-test-disabled-card", true);
			await disableFeature(page, "hideWatchedVideos.enabled");
			await expectCardState(page, "yte-test-disabled-card", false);
			await enableFeature(page, "hideWatchedVideos.enabled");
			await expectCardState(page, "yte-test-disabled-card", true);
		});

		test(`hides a card rendered after enabling and one whose bar fills in late on ${pageType} (${tag})`, async ({
			page
		}) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "hideWatchedVideos.enabled");
			// The infinite-scroll case: a card the feed appends after enabling is picked up
			// from the mutation bus with no navigation or config change.
			await injectCard(page, {
				id: "yte-test-late-card",
				percent: 99,
				tag,
				title: "Late appended finished card"
			});
			await expectCardState(page, "yte-test-late-card", true);
			// A card whose progress bar only reaches its final width after the first scan is
			// re-read when the bar's style changes.
			await injectCard(page, {
				id: "yte-test-late-bar",
				percent: 10,
				tag,
				title: "Card whose bar fills in late"
			});
			await expectCardState(page, "yte-test-late-bar", false);
			await setCardPercent(page, "yte-test-late-bar", 96);
			await expectCardState(page, "yte-test-late-bar", true);
		});
	}

	for (const pageType of [search, channel_videos]) {
		test(`does not run on ${pageType}: watched cards stay findable there`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await injectCard(page, {
				id: "yte-test-excluded-card",
				percent: 100,
				tag: "ytd-video-renderer",
				title: "Finished card on an excluded page"
			});
			await enableFeature(page, "hideWatchedVideos.enabled");
			// Search and channel pages are deliberately excluded so a watched video can still
			// be found there; even a fully watched card is left untouched.
			await expectToStay(
				() => readCard(page, "yte-test-excluded-card"),
				{
					display: expect.any(String),
					hidden: false
				},
				{ durationMs: 2000, page }
			);
		});
	}

	test(`hides watched videos in the ${watch} sidebar recommendations`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await injectCard(page, {
			id: "yte-test-sidebar-finished",
			percent: 100,
			tag: "ytd-compact-video-renderer",
			title: "Finished sidebar card"
		});
		await injectCard(page, {
			id: "yte-test-sidebar-partial",
			percent: 50,
			tag: "ytd-compact-video-renderer",
			title: "Half watched sidebar card"
		});
		await enableFeature(page, "hideWatchedVideos.enabled");
		// Sidebar cards carry the same thumbnail progress bar, so the default threshold
		// hides the finished recommendation and leaves the partial one to be resumed.
		await expectCardState(page, "yte-test-sidebar-finished", true);
		await expectCardState(page, "yte-test-sidebar-partial", false);
	});

	test("hides lockup-markup cards by their segment width", async ({ page }) => {
		await navigateToPageType(page, watch);
		// Home/subscriptions render yt-lockup-view-model cards whose watched bar is the
		// view-model segment div, not the legacy renderer's #progress (probed Dec 2026).
		await injectCard(page, {
			barStyle: "lockup",
			id: "yte-test-lockup-finished",
			percent: 97,
			tag: "yt-lockup-view-model",
			title: "Finished lockup card"
		});
		await injectCard(page, {
			barStyle: "lockup",
			id: "yte-test-lockup-partial",
			percent: 50,
			tag: "yt-lockup-view-model",
			title: "Half watched lockup card"
		});
		await enableFeature(page, "hideWatchedVideos.enabled");
		await expectCardState(page, "yte-test-lockup-finished", true);
		await expectCardState(page, "yte-test-lockup-partial", false);
	});

	test("hides a video after it has been shown the threshold number of times", async ({ page }) => {
		await navigateToPageType(page, watch);
		await setFeatureValue(page, "hideWatchedVideos.shownThreshold", 2);
		await enableFeature(page, "hideWatchedVideos.enabled");
		const videoId = "shownTestVideo1";
		await injectCard(page, {
			id: "yte-test-shown-first",
			percent: null,
			tag: "ytd-rich-item-renderer",
			title: "Shown once",
			videoId
		});
		await expectCardState(page, "yte-test-shown-first", false);
		// Give the visibility observer time to register the first rendering as shown:
		// reaching the threshold on the second rendering below proves it counted.
		await page.waitForTimeout(1500);
		// A second rendering of the same video (the feed showing it again) reaches the
		// threshold and hides it.
		await page.evaluate(() => document.getElementById("yte-test-shown-first")?.remove());
		await injectCard(page, {
			id: "yte-test-shown-second",
			percent: null,
			tag: "ytd-rich-item-renderer",
			title: "Shown twice",
			videoId
		});
		await expectCardState(page, "yte-test-shown-second", true);
	});

	test("does not let the shown-times rule hide a video the user started watching", async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		const videoId = "shownTestVideo2";
		// Threshold 1: a single shown impression is enough to hide — for a video with no
		// progress bar. Engagement (any progress bar) must still win over the shown rule.
		await setFeatureValue(page, "hideWatchedVideos.shownThreshold", 1);
		await enableFeature(page, "hideWatchedVideos.enabled");
		await injectCard(page, {
			id: "yte-test-shown-barless",
			percent: null,
			tag: "ytd-rich-item-renderer",
			title: "Never started",
			videoId
		});
		await expectCardState(page, "yte-test-shown-barless", true);
		// But a rendering carrying any progress bar is engagement: the shown rule never
		// applies to it, whatever the count says (and the count is pruned).
		await injectCard(page, {
			id: "yte-test-shown-engaged",
			percent: 10,
			tag: "ytd-rich-item-renderer",
			title: "Started but barely watched",
			videoId
		});
		await expectToStay(async () => (await readCard(page, "yte-test-shown-engaged")).hidden, false, {
			durationMs: 2000,
			page
		});
	});

	test("excludes music videos from hiding by default but hides them when exclusion is off", async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setFeatureValue(page, "hideWatchedVideos.minWatchedPercent", 75);
		await enableFeature(page, "hideWatchedVideos.enabled");
		// dQw4w9WgXcQ is category Music; epUk3T2Kfno is Pets & Animals (probed player
		// responses). Same 97% bar: only the non-music card hides.
		await injectCard(page, {
			id: "yte-test-music-card",
			percent: 97,
			tag: "ytd-rich-item-renderer",
			title: "Music video card",
			videoId: "dQw4w9WgXcQ"
		});
		await injectCard(page, {
			id: "yte-test-nonmusic-card",
			percent: 97,
			tag: "ytd-rich-item-renderer",
			title: "Non-music video card",
			videoId: "epUk3T2Kfno"
		});
		await expectCardState(page, "yte-test-nonmusic-card", true);
		// The category lookup for the music card resolves in the same window; it stays visible.
		await expectToStay(async () => (await readCard(page, "yte-test-music-card")).hidden, false, {
			durationMs: 4000,
			page
		});
		// Turning the exclusion off hides the music card on the next scan.
		await setFeatureValue(page, "hideWatchedVideos.excludeMusicVideos", false);
		await expectCardState(page, "yte-test-music-card", true);
	});

	test("keeps shown counts across a page reload", async ({ page }) => {
		await navigateToPageType(page, watch);
		await setFeatureValue(page, "hideWatchedVideos.shownThreshold", 2);
		await enableFeature(page, "hideWatchedVideos.enabled");
		const videoId = "shownPersist1";
		await injectCard(page, {
			id: "yte-test-persist-first",
			percent: null,
			tag: "ytd-rich-item-renderer",
			title: "Shown before reload",
			videoId
		});
		await scrollCardIntoView(page, "yte-test-persist-first");
		await expectCardState(page, "yte-test-persist-first", false);
		await page.reload();
		await page.waitForTimeout(2000);
		// Re-rendering the same video after reload reaches the persisted threshold.
		await injectCard(page, {
			id: "yte-test-persist-second",
			percent: null,
			tag: "ytd-rich-item-renderer",
			title: "Shown after reload",
			videoId
		});
		await scrollCardIntoView(page, "yte-test-persist-second");
		await expectCardState(page, "yte-test-persist-second", true);
	});

	test("forgets the shown count when the card is clicked", async ({ page }) => {
		await navigateToPageType(page, watch);
		await setFeatureValue(page, "hideWatchedVideos.shownThreshold", 3);
		await enableFeature(page, "hideWatchedVideos.enabled");
		const videoId = "shownClick01";
		const showOnce = async (id: string) => {
			await injectCard(page, {
				id,
				percent: null,
				tag: "ytd-rich-item-renderer",
				title: "Shown card",
				videoId
			});
			await scrollCardIntoView(page, id);
		};
		await showOnce("yte-test-click-first");
		await page.evaluate(() => document.getElementById("yte-test-click-first")?.remove());
		await showOnce("yte-test-click-second");
		await expectCardState(page, "yte-test-click-second", false);
		// Clicking the card is engagement: following its link prunes the count before navigation.
		// Dispatched in-page because the upgraded card element covers the fixture anchor, so
		// Playwright's actionability checks never pass on it.
		await page.evaluate(() =>
			document.querySelector<HTMLAnchorElement>("#yte-test-click-second a")?.click()
		);
		await page.waitForURL(/\/watch\?v=shownClick01/, { timeout: 15_000 });
		await navigateToPageType(page, watch);
		// One showing after the click: had the count survived, this third showing would hide
		// the card; pruned, it takes three fresh showings.
		await showOnce("yte-test-click-third");
		await expectCardState(page, "yte-test-click-third", false);
		await page.evaluate(() => document.getElementById("yte-test-click-third")?.remove());
		await showOnce("yte-test-click-fourth");
		await expectCardState(page, "yte-test-click-fourth", false);
		await page.evaluate(() => document.getElementById("yte-test-click-fourth")?.remove());
		await showOnce("yte-test-click-fifth");
		await expectCardState(page, "yte-test-click-fifth", true);
	});

	test("does not let the shown-times rule hide a music video", async ({ page }) => {
		await navigateToPageType(page, watch);
		await setFeatureValue(page, "hideWatchedVideos.shownThreshold", 1);
		await enableFeature(page, "hideWatchedVideos.enabled");
		await injectCard(page, {
			id: "yte-test-shown-music",
			percent: null,
			tag: "ytd-rich-item-renderer",
			title: "Music video shown once",
			videoId: "dQw4w9WgXcQ"
		});
		await scrollCardIntoView(page, "yte-test-shown-music");
		// At threshold 1 the impression alone would hide it; the music exemption wins once
		// the category lookup lands (the dwell covers that window).
		await expectToStay(async () => (await readCard(page, "yte-test-shown-music")).hidden, false, {
			durationMs: 4000,
			page
		});
		await injectCard(page, {
			id: "yte-test-shown-nonmusic",
			percent: null,
			tag: "ytd-rich-item-renderer",
			title: "Non-music video shown once",
			videoId: "epUk3T2Kfno"
		});
		await scrollCardIntoView(page, "yte-test-shown-nonmusic");
		await expectCardState(page, "yte-test-shown-nonmusic", true);
	});
});
