import type { Page } from "@playwright/test";

import type { YtLockupViewModelElement } from "@/src/utils/dom/nativeComponents";

import {
	LOCKUP_MENU_WRAPPER_SELECTOR,
	LOCKUP_SELECTOR,
	SEARCH_MENU_SLOT_SELECTOR,
	SEARCH_ROW_SELECTOR,
	SEARCH_ROW_THUMBNAIL_SELECTOR
} from "@/src/features/saveToWatchLaterButton/constants";
import { metadata } from "@/src/features/saveToWatchLaterButton/index.metadata";
import { expectToStay } from "@/src/utils/_tests/assertions";
import { hasAuthState } from "@/src/utils/_tests/auth";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import {
	navigateToPage,
	navigateToPageType,
	reloadPage,
	spaNavigateToRelatedVideo,
	waitForExtensionReady
} from "@/src/utils/_tests/navigation";
import { resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	WATCH_LATER_ACTIONS_ROW_BUTTON_SELECTOR as ACTIONS_ROW_BUTTON_SELECTOR,
	WATCH_LATER_BUTTON_CLASS as BUTTON_CLASS,
	WATCH_LATER_BUTTON_SELECTOR as BUTTON_SELECTOR,
	readActionsRowIcon,
	WATCH_LATER_SAVED_ICON as SAVED_ICON,
	settleActionsRowIcon,
	WATCH_LATER_UNSAVED_ICON as UNSAVED_ICON
} from "@/src/utils/_tests/watchLater";
import {
	expect,
	test,
	verifyDefaults,
	verifyReEnableCycle,
	verifyReloadPersistence
} from "@/tests/harness";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);

// The feature builds its home page container query from the page subtype (index.ts); the tests only look there.
const HOME_CONTAINER_SELECTOR = "ytd-two-column-browse-results-renderer[page-subtype='home']";
// Marks the one card a test acts on, so later assertions cannot silently pass on a different card.
const MARKED_LOCKUP_ATTRIBUTE = "data-yte-test-lockup";
// The saved/unsaved state is carried by the icon (see the watchLater harness) and the label on the native button.
const SAVE_LABEL = localeText("pages.content.features.saveToWatchLaterButton.extras.saveVideo");
const REMOVE_LABEL = localeText("pages.content.features.saveToWatchLaterButton.extras.removeVideo");
// The feature renders its own snackbar for both directions, matching YouTube's: a save
// carries the video thumbnail, a removal is text-only.
const REMOVED_TOAST_TEXT = localeText(
	"pages.content.features.saveToWatchLaterButton.extras.removedVideo"
);
const SAVED_TOAST_TEXT = localeText(
	"pages.content.features.saveToWatchLaterButton.extras.savedVideo"
);
const { home, search, watch } = pageTypeRecord;

async function clickActionsRowButton(page: Page): Promise<void> {
	await page.locator(`${ACTIONS_ROW_BUTTON_SELECTOR} button`).first().click();
}

async function expectRemovedToast(page: Page): Promise<void> {
	const snackbar = page
		.locator("snackbar-view-model")
		.filter({ hasText: REMOVED_TOAST_TEXT })
		.first();
	await expect(snackbar).toBeVisible({ timeout: 10000 });
	// YouTube's removal snackbar is text-only; the save one carries a thumbnail.
	await expect(snackbar.locator("img")).toHaveCount(0);
}

async function expectSavedToast(page: Page): Promise<void> {
	const snackbar = page
		.locator("snackbar-view-model")
		.filter({ hasText: SAVED_TOAST_TEXT })
		.first();
	await expect(snackbar).toBeVisible({ timeout: 10000 });
	// YouTube's save snackbar carries the video thumbnail on the left.
	await expect(snackbar.locator("img")).toBeAttached({ timeout: 5000 });
}

/** Marks the feed card built from `videoId`, so later assertions cannot silently pass on a different card. */
async function markCardForVideo(page: Page, videoId: string): Promise<void> {
	const marked = await page.evaluate(
		({ buttonClass, containerSelector, lockupSelector, marker, videoId }) => {
			// Same read as the feature's readLockupData: rawProps first, then the content-id class newer lockups render.
			const readLockup = (lockup: Element): null | { contentId?: string; contentType?: string } => {
				const { rawProps } = lockup as YtLockupViewModelElement;
				if (typeof rawProps?.data === "function") return rawProps.data();
				const host = lockup.querySelector(".ytLockupViewModelHost");
				const contentId = [...(host?.classList ?? [])]
					.find((name) => name.startsWith("content-id-"))
					?.slice("content-id-".length);
				if (!contentId) return null;
				const href = lockup.querySelector("a.ytLockupViewModelContentImage")?.getAttribute("href");
				if (!href) return { contentId };
				const url = new URL(href, location.origin);
				const isVideo = url.pathname === "/watch" && !url.searchParams.has("list");
				return {
					contentId,
					contentType: isVideo ? "LOCKUP_CONTENT_TYPE_VIDEO" : "LOCKUP_CONTENT_TYPE_PLAYLIST"
				};
			};
			const container = document.querySelector(containerSelector);
			if (!container) return false;
			for (const lockup of container.querySelectorAll(lockupSelector)) {
				if (!lockup.querySelector(`.${buttonClass}`)) continue;
				const contentId = readLockup(lockup)?.contentId ?? null;
				if (contentId !== videoId) continue;
				lockup.setAttribute(marker, "");
				return true;
			}
			return false;
		},
		{
			buttonClass: BUTTON_CLASS,
			containerSelector: HOME_CONTAINER_SELECTOR,
			lockupSelector: LOCKUP_SELECTOR,
			marker: MARKED_LOCKUP_ATTRIBUTE,
			videoId
		}
	);
	expect(marked, `no feed card with a save button for video ${videoId}`).toBe(true);
}

/** Returns the video ids of the first `limit` feed cards that carry a save button. */
async function readCardVideoIds(page: Page, limit: number): Promise<string[]> {
	return page.evaluate(
		({ buttonClass, containerSelector, limit, lockupSelector }) => {
			// Same read as the feature's readLockupData: rawProps first, then the content-id class newer lockups render.
			const readLockup = (lockup: Element): null | { contentId?: string; contentType?: string } => {
				const { rawProps } = lockup as YtLockupViewModelElement;
				if (typeof rawProps?.data === "function") return rawProps.data();
				const host = lockup.querySelector(".ytLockupViewModelHost");
				const contentId = [...(host?.classList ?? [])]
					.find((name) => name.startsWith("content-id-"))
					?.slice("content-id-".length);
				if (!contentId) return null;
				const href = lockup.querySelector("a.ytLockupViewModelContentImage")?.getAttribute("href");
				if (!href) return { contentId };
				const url = new URL(href, location.origin);
				const isVideo = url.pathname === "/watch" && !url.searchParams.has("list");
				return {
					contentId,
					contentType: isVideo ? "LOCKUP_CONTENT_TYPE_VIDEO" : "LOCKUP_CONTENT_TYPE_PLAYLIST"
				};
			};
			const container = document.querySelector(containerSelector);
			const ids: string[] = [];
			if (!container) return ids;
			for (const lockup of container.querySelectorAll(lockupSelector)) {
				if (ids.length >= limit) break;
				if (!lockup.querySelector(`.${buttonClass}`)) continue;
				const contentId = readLockup(lockup)?.contentId ?? null;
				// YouTube video ids have exactly 11 characters, and one video can occupy two cards.
				if (
					typeof contentId === "string" &&
					/^[\w-]{11}$/.test(contentId) &&
					!ids.includes(contentId)
				)
					ids.push(contentId);
			}
			return ids;
		},
		{
			buttonClass: BUTTON_CLASS,
			containerSelector: HOME_CONTAINER_SELECTOR,
			limit,
			lockupSelector: LOCKUP_SELECTOR
		}
	);
}

/**
 * Counts the feed cards the feature is responsible for, using its own eligibility rules: a lockup with
 * unreadable data can hydrate on a later pass, and a lockup without YouTube's menu wrapper has nowhere to put
 * a button, so neither is counted as a miss.
 */
async function readLockupStats(page: Page) {
	return page.evaluate(
		({ buttonClass, containerSelector, lockupSelector, menuWrapperSelector }) => {
			// Same read as the feature's readLockupData: rawProps first, then the content-id class newer lockups render.
			const readLockup = (lockup: Element): null | { contentId?: string; contentType?: string } => {
				const { rawProps } = lockup as YtLockupViewModelElement;
				if (typeof rawProps?.data === "function") return rawProps.data();
				const host = lockup.querySelector(".ytLockupViewModelHost");
				const contentId = [...(host?.classList ?? [])]
					.find((name) => name.startsWith("content-id-"))
					?.slice("content-id-".length);
				if (!contentId) return null;
				const href = lockup.querySelector("a.ytLockupViewModelContentImage")?.getAttribute("href");
				if (!href) return { contentId };
				const url = new URL(href, location.origin);
				const isVideo = url.pathname === "/watch" && !url.searchParams.has("list");
				return {
					contentId,
					contentType: isVideo ? "LOCKUP_CONTENT_TYPE_VIDEO" : "LOCKUP_CONTENT_TYPE_PLAYLIST"
				};
			};
			const container = document.querySelector(containerSelector);
			const lockups = container ? [...container.querySelectorAll(lockupSelector)] : [];
			const stats = { nonVideo: 0, nonVideoWithButton: 0, saveable: 0, saveableMissingButton: 0 };
			for (const lockup of lockups) {
				const data = readLockup(lockup);
				if (!data) continue;
				const { contentId, contentType } = data;
				const hasButton = lockup.querySelector(`.${buttonClass}`) !== null;
				const isSaveable = contentType
					? contentType === "LOCKUP_CONTENT_TYPE_VIDEO"
					: typeof contentId === "string" && /^[\w-]{11}$/.test(contentId);
				if (!isSaveable) {
					stats.nonVideo++;
					if (hasButton) stats.nonVideoWithButton++;
					continue;
				}
				if (!lockup.querySelector(menuWrapperSelector)) continue;
				stats.saveable++;
				if (!hasButton) stats.saveableMissingButton++;
			}
			return stats;
		},
		{
			buttonClass: BUTTON_CLASS,
			containerSelector: HOME_CONTAINER_SELECTOR,
			lockupSelector: LOCKUP_SELECTOR,
			menuWrapperSelector: LOCKUP_MENU_WRAPPER_SELECTOR
		}
	);
}

/** Returns the video ids of the first `limit` search rows that carry a save button. */
async function readSearchRowVideoIds(page: Page, limit: number): Promise<string[]> {
	return page.evaluate(
		({ buttonClass, limit, rowSelector, thumbnailSelector }) => {
			const ids: string[] = [];
			for (const row of document.querySelectorAll(rowSelector)) {
				if (ids.length >= limit) break;
				if (!row.querySelector(`.${buttonClass}`)) continue;
				const { data } = row as { data?: { videoId?: unknown } };
				const fromData = typeof data?.videoId === "string" ? data.videoId : "";
				const href =
					row.querySelector<HTMLAnchorElement>(thumbnailSelector)?.getAttribute("href") ?? "";
				const fromHref = new URLSearchParams(href.split("?")[1] ?? "").get("v") ?? "";
				// Same fallback the feature uses, and video ids have exactly 11 characters.
				const id = fromData || fromHref;
				if (/^[\w-]{11}$/.test(id) && !ids.includes(id)) ids.push(id);
			}
			return ids;
		},
		{
			buttonClass: BUTTON_CLASS,
			limit,
			rowSelector: SEARCH_ROW_SELECTOR,
			thumbnailSelector: SEARCH_ROW_THUMBNAIL_SELECTOR
		}
	);
}

/**
 * Resolves whether a video is already in Watch Later, in a throwaway tab so the page under test keeps its feed
 * and its marked card. Card buttons are always built in the unsaved state (buttons.ts `createSaveButton`
 * defaults `saved` to false), so the actions-row button on the video's own watch page is the only surface that
 * runs the `isVideoInPlaylist` check. Returns null when the state could not be resolved, so a video that
 * cannot be read is never mistaken for an unsaved one.
 */
async function readWatchLaterMembership(page: Page, videoId: string): Promise<boolean | null> {
	const probe = await page.context().newPage();
	try {
		await navigateToPage(probe, `https://www.youtube.com/watch?v=${videoId}`);
		await waitForExtensionReady(probe);
		await expect(probe.locator(ACTIONS_ROW_BUTTON_SELECTOR)).toBeAttached({ timeout: 20000 });
		return (await settleActionsRowIcon(probe)) === SAVED_ICON;
	} catch {
		return null;
	} finally {
		await probe.close();
	}
}

/**
 * Best-effort removal of a video this spec added to Watch Later, for cleanup after a failed assertion. Membership reads
 * can trail the add, so the page is reopened a few times until it shows the video as saved.
 */
async function removeFromWatchLater(page: Page, videoId: string): Promise<void> {
	try {
		for (let attempt = 0; attempt < 4; attempt++) {
			await navigateToPage(page, `https://www.youtube.com/watch?v=${videoId}`);
			await waitForExtensionReady(page);
			await expect(page.locator(ACTIONS_ROW_BUTTON_SELECTOR)).toBeAttached({ timeout: 20000 });
			if ((await settleActionsRowIcon(page)) === SAVED_ICON) {
				await clickActionsRowButton(page);
				await expect
					.poll(async () => readActionsRowIcon(page), { timeout: 15000 })
					.toBe(UNSAVED_ICON);
				return;
			}
			await page.waitForTimeout(10000);
		}
	} catch {
		// cleanup is best effort; the assertion that failed is the error worth reporting
	}
}

/** Scrolls the feed to its end until `predicate` holds. Returns false instead of failing when it never does. */
async function scrollFeedUntil(
	page: Page,
	predicate: () => Promise<boolean>,
	timeout = 45000
): Promise<boolean> {
	try {
		await expect
			.poll(
				async () => {
					await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
					return predicate();
				},
				{ intervals: [1000], timeout }
			)
			.toBe(true);
		return true;
	} catch {
		return false;
	}
}

/** Takes YouTube's command pipeline (ytd-app.resolveCommand) off the page, the way an older or changed page shell would. */
async function withoutCommandPipeline(page: Page): Promise<void> {
	await page.evaluate(() => {
		const app = document.querySelector<HTMLElement & { resolveCommand?: unknown }>("ytd-app");
		if (app) app.resolveCommand = undefined;
	});
}

test.describe("saveToWatchLaterButton", () => {
	const assertOn = (page: Page) =>
		expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
	const assertOff = (page: Page) => expect(page.locator(BUTTON_SELECTOR)).not.toBeAttached();
	const subject = { assertOff, assertOn };

	for (const pageType of testPages) {
		test(`save button should appear when enabled on ${pageType}`, async ({ page }) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			await navigateToPageType(page, pageType);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
		});

		test(`save button should not appear by default on ${pageType}`, async ({ page }) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			// Fresh page with the shipped defaults, before any enable: the feature puts its class
			// on every button it renders, card and actions row alike, so none may be attached.
			await verifyDefaults(page, pageType, subject);
		});

		test(`save button should re-appear after disable then re-enable on ${pageType}`, async ({
			page
		}) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			await verifyReEnableCycle(page, pageType, "saveToWatchLaterButton", subject);
		});
	}

	// getFixture is deterministic, so the old per-page-type test navigated to the URL it was already on. Only
	// watch has a genuine in-page navigation, and it is also the only page with the actions-row button.
	test(`save button should persist after in-page navigation on ${watch}`, async ({ page }) => {
		test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
		await navigateToPageType(page, watch);
		await enableFeature(page, "saveToWatchLaterButton.enabled");
		await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
		await spaNavigateToRelatedVideo(page);
		await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
		// onNavigate removes the stale actions-row button before rebuilding it, so the next video gets exactly one.
		await expect
			.poll(async () => page.locator(ACTIONS_ROW_BUTTON_SELECTOR).count(), { timeout: 10000 })
			.toBe(1);
	});

	// The load-time path branches three ways now: watch, search's list container, and the browse page-subtype
	// interpolation. Subscriptions repeats the home shape, so only those three get the reload pass.
	for (const pageType of [home, search, watch] as const) {
		test(`save button should persist after full page reload on ${pageType}`, async ({ page }) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			await verifyReloadPersistence(page, pageType, "saveToWatchLaterButton", subject);
		});
	}

	test(`save button should be removed when navigating in-page to a non-target page`, async ({
		page
	}) => {
		test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
		await navigateToPageType(page, home);
		await enableFeature(page, "saveToWatchLaterButton.enabled");
		await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
		// A cold load of a non-target page cannot fail: the feature only observes containers that page never
		// renders. Clicking through to a channel page makes the page gate run the removal instead.
		// :visible because the grid can carry invisible channel links (ad-area cards) that resolve first
		// in DOM order but can never be clicked.
		const channelLink = page.locator('ytd-rich-grid-renderer a[href^="/@"]:visible').first();
		await expect(channelLink).toBeAttached({ timeout: 15000 });
		await channelLink.evaluate((el) => el.scrollIntoView({ block: "center" }));
		await channelLink.click();
		await page.waitForURL((url) => url.pathname.startsWith("/@"), { timeout: 30000 });
		await waitForExtensionReady(page);
		await expect(page.locator(BUTTON_SELECTOR)).toHaveCount(0, { timeout: 30000 });
	});

	test.describe("watch page actions row", () => {
		test("renders a native toggle button in the actions row", async ({ page }) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			await navigateToPageType(page, watch);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			const actionsRowButton = page.locator(ACTIONS_ROW_BUTTON_SELECTOR);
			await expect(actionsRowButton).toBeAttached({ timeout: 10000 });
			// The button is built from YouTube's own component, so the props we set have to survive its render. The
			// account decides which state it renders: the fixture video may already be in Watch Later, and the toggle
			// test below can hold it there while this one runs on another worker.
			const iconName = await settleActionsRowIcon(page);
			expect(
				[SAVED_ICON, UNSAVED_ICON],
				"the actions row button rendered an unknown icon"
			).toContain(iconName);
			await expect(actionsRowButton.locator("button")).toHaveAccessibleName(
				iconName === SAVED_ICON ? REMOVE_LABEL : SAVE_LABEL,
				{
					timeout: 10000
				}
			);
		});

		test("clicking the actions row button toggles between the save and saved states", async ({
			page
		}) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			// Same proven cross-file interference as playlistManagementButtons.spec.ts:414-420: these
			// tests write this account's Watch Later while sibling specs do the same, and no poll can
			// out-wait an active writer. The suite skips them and the solo lane runs them afterwards:
			//   PLAYWRIGHT_WORKERS=1 YTE_SOLO_LANE=1 pnpm exec playwright test src/features/__tests__/saveToWatchLaterButton.spec.ts --project=chromium
			test.skip(
				!process.env.YTE_SOLO_LANE,
				"solo lane: cross-file Watch Later writes (run with YTE_SOLO_LANE=1 after the suite)"
			);
			test.setTimeout(120_000);
			await navigateToPageType(page, watch);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			const actionsRowButton = page.locator(ACTIONS_ROW_BUTTON_SELECTOR);
			await expect(actionsRowButton).toBeAttached({ timeout: 15000 });
			// Both clicks are asserted against the settled starting state, and the second click restores it, so
			// the run leaves the account exactly as it found it whichever state the video starts in.
			const initialIcon = await settleActionsRowIcon(page);
			// An unknown settled state would make the direction below guesswork, and a wrong guess is exactly what
			// would leave the account changed.
			expect(
				[SAVED_ICON, UNSAVED_ICON],
				"the actions row button settled in an unknown state"
			).toContain(initialIcon);
			const flippedIcon = initialIcon === SAVED_ICON ? UNSAVED_ICON : SAVED_ICON;
			await clickActionsRowButton(page);
			await expect.poll(async () => readActionsRowIcon(page), { timeout: 15000 }).toBe(flippedIcon);
			await expect(actionsRowButton.locator("button").first()).toHaveAccessibleName(
				flippedIcon === SAVED_ICON ? REMOVE_LABEL : SAVE_LABEL,
				{
					timeout: 10000
				}
			);
			if (flippedIcon === UNSAVED_ICON) await expectRemovedToast(page);
			else await expectSavedToast(page);
			await clickActionsRowButton(page);
			await expect.poll(async () => readActionsRowIcon(page), { timeout: 15000 }).toBe(initialIcon);
			await expect(actionsRowButton.locator("button").first()).toHaveAccessibleName(
				initialIcon === SAVED_ICON ? REMOVE_LABEL : SAVE_LABEL,
				{
					timeout: 10000
				}
			);
			if (initialIcon === UNSAVED_ICON) await expectRemovedToast(page);
			else await expectSavedToast(page);
		});

		test("falls back to the Innertube client when YouTube's command pipeline is unavailable", async ({
			page
		}) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			// Same proven cross-file interference as playlistManagementButtons.spec.ts:414-420: these
			// tests write this account's Watch Later while sibling specs do the same, and no poll can
			// out-wait an active writer. The suite skips them and the solo lane runs them afterwards:
			//   PLAYWRIGHT_WORKERS=1 YTE_SOLO_LANE=1 pnpm exec playwright test src/features/__tests__/saveToWatchLaterButton.spec.ts --project=chromium
			test.skip(
				!process.env.YTE_SOLO_LANE,
				"solo lane: cross-file Watch Later writes (run with YTE_SOLO_LANE=1 after the suite)"
			);
			test.setTimeout(120_000);
			await navigateToPageType(page, watch);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			const actionsRowButton = page.locator(ACTIONS_ROW_BUTTON_SELECTOR);
			await expect(actionsRowButton).toBeAttached({ timeout: 15000 });
			const initialIcon = await settleActionsRowIcon(page);
			expect(
				[SAVED_ICON, UNSAVED_ICON],
				"the actions row button settled in an unknown state"
			).toContain(initialIcon);
			const flippedIcon = initialIcon === SAVED_ICON ? UNSAVED_ICON : SAVED_ICON;
			// The feature hands an edit to ytd-app.resolveCommand first. Without it the request goes through the
			// extension's own Innertube client, which still reaches the same endpoint.
			await withoutCommandPipeline(page);
			const editRequest = page.waitForResponse(
				(response) => response.url().includes("/youtubei/v1/browse/edit_playlist"),
				{ timeout: 20000 }
			);
			await clickActionsRowButton(page);
			expect((await editRequest).ok()).toBe(true);
			await expect.poll(async () => readActionsRowIcon(page), { timeout: 15000 }).toBe(flippedIcon);
			// Back to the starting state through the same path, so the account is left as it was found.
			const restoreRequest = page.waitForResponse(
				(response) => response.url().includes("/youtubei/v1/browse/edit_playlist"),
				{ timeout: 20000 }
			);
			await clickActionsRowButton(page);
			expect((await restoreRequest).ok()).toBe(true);
			await expect.poll(async () => readActionsRowIcon(page), { timeout: 15000 }).toBe(initialIcon);
		});

		test("reports a failed fallback save on the button itself", async ({ page }) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			test.setTimeout(120_000);
			await navigateToPageType(page, watch);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			const actionsRowButton = page.locator(ACTIONS_ROW_BUTTON_SELECTOR);
			await expect(actionsRowButton).toBeAttached({ timeout: 15000 });
			const initialIcon = await settleActionsRowIcon(page);
			expect(
				[SAVED_ICON, UNSAVED_ICON],
				"the actions row button settled in an unknown state"
			).toContain(initialIcon);
			// With YouTube's pipeline gone the edit goes through the Innertube client, and with the endpoint blocked that
			// fails. The pipeline would have carried the error toast too, so the message lands in the extension's tooltip
			// on the button, the button is released again and the state stays what it was.
			await withoutCommandPipeline(page);
			await page.route("**/youtubei/v1/browse/edit_playlist*", (route) => route.abort());
			try {
				await clickActionsRowButton(page);
				const tooltip = page.locator("#yte-feature-saveToWatchLaterButton-tooltip");
				await expect(tooltip).toBeAttached({ timeout: 15000 });
				await expect(tooltip).toContainText(
					localeText(
						initialIcon === SAVED_ICON
							? "pages.content.features.saveToWatchLaterButton.extras.failedToRemoveVideo"
							: "pages.content.features.saveToWatchLaterButton.extras.failedToSaveVideo"
					)
				);
				await expect(actionsRowButton.locator("button").first()).toBeEnabled({ timeout: 10000 });
				expect(await readActionsRowIcon(page)).toBe(initialIcon);
			} finally {
				await page.unroute("**/youtubei/v1/browse/edit_playlist*");
			}
		});

		test("actions row button shows the saved state for a video already in Watch Later", async ({
			page
		}) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			// Same proven cross-file interference as playlistManagementButtons.spec.ts:414-420: these
			// tests write this account's Watch Later while sibling specs do the same, and no poll can
			// out-wait an active writer. The suite skips them and the solo lane runs them afterwards:
			//   PLAYWRIGHT_WORKERS=1 YTE_SOLO_LANE=1 pnpm exec playwright test src/features/__tests__/saveToWatchLaterButton.spec.ts --project=chromium
			test.skip(
				!process.env.YTE_SOLO_LANE,
				"solo lane: cross-file Watch Later writes (run with YTE_SOLO_LANE=1 after the suite)"
			);
			test.setTimeout(180_000);
			await navigateToPageType(page, watch);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			await expect(page.locator(ACTIONS_ROW_BUTTON_SELECTOR)).toBeAttached({ timeout: 15000 });
			const initialIcon = await settleActionsRowIcon(page);
			if (initialIcon === UNSAVED_ICON) {
				// YouTube's pipeline flips the icon before the request completes; a reload right then aborts the
				// save, and the membership check after it finds nothing.
				const saveRequest = page.waitForResponse(
					(response) => response.url().includes("/youtubei/v1/browse/edit_playlist"),
					{
						timeout: 20000
					}
				);
				await clickActionsRowButton(page);
				await expect
					.poll(async () => readActionsRowIcon(page), { timeout: 15000 })
					.toBe(SAVED_ICON);
				expect((await saveRequest).ok()).toBe(true);
			}
			// A fresh load always inserts the button unsaved, so only the membership check can turn it saved.
			// The membership query reads the same pipeline as Watch Later's progress propagation, which has
			// served stale state for over 30s under load, so this polls as long as that case does.
			await reloadPage(page, watch);
			await expect(page.locator(ACTIONS_ROW_BUTTON_SELECTOR)).toBeAttached({ timeout: 15000 });
			await expect.poll(async () => readActionsRowIcon(page), { timeout: 60_000 }).toBe(SAVED_ICON);
			await expect(
				page.locator(`${ACTIONS_ROW_BUTTON_SELECTOR} button`).first()
			).toHaveAccessibleName(REMOVE_LABEL, { timeout: 10000 });
			if (initialIcon === UNSAVED_ICON) {
				// Leave the account as it was found.
				await clickActionsRowButton(page);
				await expect
					.poll(async () => readActionsRowIcon(page), { timeout: 15000 })
					.toBe(UNSAVED_ICON);
				await expectRemovedToast(page);
			}
		});
	});

	test.describe("home feed cards", () => {
		test("clicking a card save button saves the video and removes that card's button for good", async ({
			page
		}) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			// Same proven cross-file interference as playlistManagementButtons.spec.ts:414-420: these
			// tests write this account's Watch Later while sibling specs do the same, and no poll can
			// out-wait an active writer. The suite skips them and the solo lane runs them afterwards:
			//   PLAYWRIGHT_WORKERS=1 YTE_SOLO_LANE=1 pnpm exec playwright test src/features/__tests__/saveToWatchLaterButton.spec.ts --project=chromium
			test.skip(
				!process.env.YTE_SOLO_LANE,
				"solo lane: cross-file Watch Later writes (run with YTE_SOLO_LANE=1 after the suite)"
			);
			test.setTimeout(240_000);
			await navigateToPageType(page, home);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
			// This test ends by removing the video from Watch Later, so it may only ever act on a video that was
			// not in the list to begin with. Only a candidate whose membership resolves to a definite false is
			// used; an unresolved one is left alone rather than assumed unsaved.
			// The first three cards starve on a busy account (sibling specs have just written the same list),
			// so the window widens with the feed itself instead of being a fixed count.
			const candidateIds: string[] = [];
			await scrollFeedUntil(
				page,
				async () => {
					for (const id of await readCardVideoIds(page, 12))
						if (!candidateIds.includes(id)) candidateIds.push(id);
					return candidateIds.length >= 6;
				},
				30000
			);
			expect(
				candidateIds.length,
				"no feed card with a save button and a readable video id"
			).toBeGreaterThan(0);
			let videoId: null | string = null;
			for (const candidateId of candidateIds) {
				// A membership read can fail to resolve (the probe page timed out loading its button); that is
				// "unknown", not "already in the list", so it gets one retry before the candidate is dropped.
				let membership = await readWatchLaterMembership(page, candidateId);
				if (membership === null) membership = await readWatchLaterMembership(page, candidateId);
				if (membership !== false) continue;
				videoId = candidateId;
				break;
			}
			test.skip(
				videoId === null,
				"no feed card resolved to a video that is not already in the user's Watch Later list"
			);
			await page.bringToFront();
			await markCardForVideo(page, videoId!);
			const markedLockup = page.locator(`${LOCKUP_SELECTOR}[${MARKED_LOCKUP_ATTRIBUTE}]`);
			const cardButton = markedLockup.locator(BUTTON_SELECTOR);
			await expect(cardButton).toBeVisible();
			await cardButton.click();
			let savedByThisTest = true;
			try {
				// markRowSaved is the only thing stopping the next observer pass from re-adding the button, and
				// the card itself has to stay put, so a vanished card cannot pass this for the wrong reason.
				await expect(cardButton).not.toBeAttached({ timeout: 10000 });
				await expectToStay(
					async () => ({ buttons: await cardButton.count(), cards: await markedLockup.count() }),
					{ buttons: 0, cards: 1 },
					{ page }
				);
				// Only the saved card is skipped: its neighbours keep their buttons.
				await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached();
				// The save reached YouTube. Its playlist service answers membership reads from a copy that can trail a
				// successful edit by a good few seconds, and a watch page reads membership once on load, so wait for a
				// fresh read to list the video before opening its page.
				await expect
					.poll(async () => readWatchLaterMembership(page, videoId!), {
						intervals: [5000],
						timeout: 90000
					})
					.toBe(true);
				await navigateToPage(page, `https://www.youtube.com/watch?v=${videoId!}`);
				await waitForExtensionReady(page);
				await expect(page.locator(ACTIONS_ROW_BUTTON_SELECTOR)).toBeAttached({ timeout: 15000 });
				await expect
					.poll(async () => readActionsRowIcon(page), { timeout: 30000 })
					.toBe(SAVED_ICON);
				// Leave the account as it was found: the pre-check proved this video was not in Watch Later.
				await clickActionsRowButton(page);
				await expect
					.poll(async () => readActionsRowIcon(page), { timeout: 15000 })
					.toBe(UNSAVED_ICON);
				await expectRemovedToast(page);
				savedByThisTest = false;
			} finally {
				// A failed assertion above must not leave the account changed either.
				if (savedByThisTest) await removeFromWatchLater(page, videoId!);
			}
		});

		test("card save button is placed in the lockup menu wrapper and keeps that wrapper visible", async ({
			page
		}) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			await navigateToPageType(page, home);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			const cardButton = page
				.locator(`${LOCKUP_SELECTOR} ${LOCKUP_MENU_WRAPPER_SELECTOR} > ${BUTTON_SELECTOR}`)
				.first();
			await expect(cardButton).toBeAttached({ timeout: 10000 });
			// YouTube only reveals the menu wrapper on hover; index.css is what keeps the save button reachable.
			await expect(
				page
					.locator(`${LOCKUP_SELECTOR}:has(${BUTTON_SELECTOR}) ${LOCKUP_MENU_WRAPPER_SELECTOR}`)
					.first()
			).toHaveCSS("display", "flex");
			await expect(cardButton).toBeVisible();
			// buttons.ts inserts it before YouTube's own menu button rather than appending it anywhere.
			const sitsBeforeNativeMenuButton = await cardButton.evaluate((el) => {
				const nativeMenuButton = el.parentElement?.querySelector("button-view-model");
				return (
					!!nativeMenuButton &&
					(el.compareDocumentPosition(nativeMenuButton) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
				);
			});
			expect(sitsBeforeNativeMenuButton).toBe(true);
		});

		test("no save button is added to mix, playlist or album lockups", async ({ page }) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			test.setTimeout(120_000);
			await navigateToPageType(page, home);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
			// Mixes, playlists and albums appear further down the feed than the first screen of videos.
			const foundNonVideoLockups = await scrollFeedUntil(
				page,
				async () => (await readLockupStats(page)).nonVideo > 0
			);
			test.skip(!foundNonVideoLockups, "the home feed rendered no mix, playlist or album lockups");
			await expectToStay(
				async () => {
					const { nonVideo, nonVideoWithButton } = await readLockupStats(page);
					return { hasNonVideoLockups: nonVideo > 0, nonVideoWithButton };
				},
				{ hasNonVideoLockups: true, nonVideoWithButton: 0 },
				{ page }
			);
		});

		test("lazily loaded feed cards receive a save button", async ({ page }) => {
			test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
			test.setTimeout(120_000);
			await navigateToPageType(page, home);
			await enableFeature(page, "saveToWatchLaterButton.enabled");
			await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
			const { saveable: saveableBeforeScrolling } = await readLockupStats(page);
			expect(saveableBeforeScrolling).toBeGreaterThan(0);
			// A new batch of cards can only be reached by the MutationObserver pass, not by the initial run.
			const feedGrew = await scrollFeedUntil(
				page,
				async () => (await readLockupStats(page)).saveable > saveableBeforeScrolling
			);
			test.skip(!feedGrew, "the home feed rendered no additional cards while scrolling");
			await expect
				.poll(
					async () => {
						const { saveable, saveableMissingButton } = await readLockupStats(page);
						return { grew: saveable > saveableBeforeScrolling, saveableMissingButton };
					},
					{ timeout: 15000 }
				)
				.toEqual({ grew: true, saveableMissingButton: 0 });
		});
	});
});

test.describe("search rows", () => {
	test("places the save button inside the search row's action menu slot", async ({ page }) => {
		test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
		await navigateToPageType(page, search);
		await enableFeature(page, "saveToWatchLaterButton.enabled");
		const slot = page.locator(SEARCH_MENU_SLOT_SELECTOR).first();
		await expect(slot.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
		// A button loose in the row means the slot selector drifted and the product is putting it in the wrong place.
		const outside = await page.evaluate(
			({ buttonClass, slotSelector }) =>
				[...document.querySelectorAll(`.${buttonClass}`)].filter(
					(button) => !button.closest(slotSelector)
				).length,
			{ buttonClass: BUTTON_CLASS, slotSelector: SEARCH_MENU_SLOT_SELECTOR }
		);
		expect(outside, "save buttons outside a search row menu slot").toBe(0);
	});

	test("clicking a search row save button saves the video and removes that row's button for good", async ({
		page
	}) => {
		test.skip(!hasAuthState(), "requires YouTube login for Innertube API");
		test.setTimeout(240_000);
		await navigateToPageType(page, search);
		await enableFeature(page, "saveToWatchLaterButton.enabled");
		await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached({ timeout: 10000 });
		// Same account discipline as the feed cards: only a video whose membership resolves to a definite
		// false may be used, and the video is removed again no matter where an assertion fails.
		const candidateIds = await readSearchRowVideoIds(page, 3);
		expect(
			candidateIds.length,
			"no search row with a save button and a readable video id"
		).toBeGreaterThan(0);
		let videoId: null | string = null;
		for (const candidateId of candidateIds) {
			if ((await readWatchLaterMembership(page, candidateId)) !== false) continue;
			videoId = candidateId;
			break;
		}
		test.skip(
			videoId === null,
			"no search row resolved to a video that is not already in the user's Watch Later list"
		);
		const row = page
			.locator(SEARCH_ROW_SELECTOR)
			.filter({ has: page.locator(`a#thumbnail[href*="v=${videoId}"]`) });
		const rowButton = row.locator(BUTTON_SELECTOR);
		await expect(rowButton).toBeVisible();
		await rowButton.click();
		let savedByThisTest = true;
		try {
			await expect(rowButton).not.toBeAttached({ timeout: 10000 });
			await expectToStay(
				async () => ({ buttons: await rowButton.count(), rows: await row.count() }),
				{ buttons: 0, rows: 1 },
				{ page }
			);
			// Only the saved row lost its button: its neighbours keep theirs.
			await expect(page.locator(BUTTON_SELECTOR).first()).toBeAttached();
			await expect
				.poll(async () => readWatchLaterMembership(page, videoId!), {
					intervals: [5000],
					timeout: 90000
				})
				.toBe(true);
			await navigateToPage(page, `https://www.youtube.com/watch?v=${videoId!}`);
			await waitForExtensionReady(page);
			await expect(page.locator(ACTIONS_ROW_BUTTON_SELECTOR)).toBeAttached({ timeout: 15000 });
			await expect.poll(async () => readActionsRowIcon(page), { timeout: 30000 }).toBe(SAVED_ICON);
			await clickActionsRowButton(page);
			await expect
				.poll(async () => readActionsRowIcon(page), { timeout: 15000 })
				.toBe(UNSAVED_ICON);
			await expectRemovedToast(page);
			savedByThisTest = false;
		} finally {
			if (savedByThisTest) await removeFromWatchLater(page, videoId!);
		}
	});
});
