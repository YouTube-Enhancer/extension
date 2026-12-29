import type { Page } from "@playwright/test";

import { expectToStay } from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { enableFeature } from "@/src/utils/_tests/features";
import {
	getFixture,
	navigateToPageType,
	waitForExtensionReady
} from "@/src/utils/_tests/navigation";
import { expect, test, verifyNonTargetSilence } from "@/tests/harness";

const { channel_home, home, shorts, watch } = pageTypeRecord;
const { url: shortsUrl } = getFixture(shorts);
const shortsId = shortsUrl.match(/\/shorts\/([^/?]+)/)?.[1];

async function clickShortsAnchor(page: Page, excludeId?: string): Promise<string> {
	const href = await page.evaluate((exclude) => {
		const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="/shorts/"]'));
		const anchor = anchors.find((a) => {
			const match = a.getAttribute("href")?.match(/^\/shorts\/([^/?#]+)\/?$/);
			return match && match[1] !== exclude;
		});
		return anchor?.getAttribute("href") ?? null;
	}, excludeId ?? "");
	expect(href, "home fixture should expose an id-bearing Shorts anchor").toBeTruthy();
	const id = href!.match(/\/shorts\/([^/?#]+)/)?.[1];
	expect(id).toBeTruthy();
	const anchor = page.locator(`a[href="${href}"]`).first();
	await anchor.scrollIntoViewIfNeeded();
	await anchor.click();
	return id!;
}

/**
 * The converted watch page must actually play the clicked video: URL alone is not enough, since a
 * bare-endpoint dispatch intermittently left the reused player on the previous Short's media (or
 * in a playback-error state) while the page showed the new video (reported Dec 2026).
 */
async function expectPlayingVideo(page: Page, id: string): Promise<void> {
	await expectWatchUrl(page, id);
	await expect.poll(() => readPlayerVideoId(page), { timeout: 30_000 }).toBe(id);
	await expect
		.poll(
			() =>
				page.evaluate(
					() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
				),
			{ timeout: 30_000 }
		)
		.toBe(false);
	await expect(page.locator(".ytp-error-content")).toHaveCount(0);
}

/**
 * Single-sample match on pathname + `v` (+ optional `t`): separate polls would sample at different
 * instants, and YouTube moves on quickly (the converted short autoplays to the next video, and the
 * watch page drops `t` once it has applied it), so a later poll can miss values an earlier one saw.
 */
async function expectWatchUrl(page: Page, id: string, t?: string): Promise<void> {
	await expect
		.poll(
			() => {
				try {
					const url = new URL(page.url());
					const matches =
						url.pathname === "/watch" &&
						url.searchParams.get("v") === id &&
						(t === undefined || url.searchParams.get("t") === t);
					return matches ? "match" : url.toString();
				} catch {
					return "unparseable";
				}
			},
			{ timeout: 30_000 }
		)
		.toBe("match");
}

async function readPlayerVideoId(page: Page): Promise<null | string> {
	return page.evaluate(() => {
		const player = document.querySelector("#movie_player") as unknown as null | {
			getVideoData?: () => { video_id?: string };
		};
		try {
			return player?.getVideoData?.().video_id ?? null;
		} catch {
			return null;
		}
	});
}

// V2 ships with the click layer, so `watch` is now a target page (its up-next shelf carries Shorts
// links) and the silence battery points at `channel_home`, which is outside the expanded
// includePages list. The reload persistence battery is omitted: its assertion replays on the same
// page type, while here the load-with-feature-on redirect is a cross-page move already covered by
// "redirects a Shorts URL when already enabled at load" below.
test(`enabling on ${channel_home}, a non-target page, stays silent`, async ({ page }) => {
	await verifyNonTargetSilence(page, channel_home, "convertShortsToRegularVideo");
});

test.describe("convertShortsToRegularVideo", () => {
	test("redirects a Shorts URL to the watch player when enabled", async ({ page }) => {
		test.setTimeout(120_000);
		expect(shortsId).toBeTruthy();
		await page.goto(shortsUrl);
		await waitForExtensionReady(page);
		// Enabling triggers the redirect, which destroys the page context the config-write ack
		// waits on, so the ack cannot be awaited first: start the write, then poll for the watch
		// URL concurrently. Once the watch URL is observed the enable has taken effect; the
		// write's own resend/ack on the new page is not what this case asserts.
		const enabling = enableFeature(page, "convertShortsToRegularVideo.enabled").catch(
			() => undefined
		);
		await expectWatchUrl(page, shortsId!);
		void enabling;
		await expect(page.locator("#movie_player video")).toBeAttached({ timeout: 30_000 });
	});

	test("redirects a Shorts URL when already enabled at load", async ({ page }) => {
		test.setTimeout(120_000);
		expect(shortsId).toBeTruthy();
		await navigateToPageType(page, watch);
		await enableFeature(page, "convertShortsToRegularVideo.enabled");
		// Poll concurrently with the navigation so the redirect is observed as it happens. The
		// `t` param's preservation through the conversion is pinned deterministically by the
		// convertShortsUrl unit test (utils.test.ts): the watch page drops `t` from the URL once
		// it applies the start time, faster than any poll can reliably sample, and start-time
		// application itself is racy, so neither URL nor player position is asserted here.
		const watching = expectWatchUrl(page, shortsId!);
		await page.goto(`${shortsUrl}?t=42`);
		await watching;
	});

	test("leaves Shorts URLs alone by default", async ({ page }) => {
		await page.goto(shortsUrl);
		await waitForExtensionReady(page);
		await expect(page.locator("#shorts-player video")).toBeAttached({ timeout: 30_000 });
		await expectToStay(
			() =>
				Promise.resolve(
					(() => {
						try {
							return new URL(page.url()).pathname;
						} catch {
							return null;
						}
					})()
				),
			`/shorts/${shortsId}`,
			{ durationMs: 3000, page }
		);
	});

	test("clicking a Shorts link on home lands on the watch player", async ({ page }) => {
		test.setTimeout(120_000);
		await navigateToPageType(page, home);
		await enableFeature(page, "convertShortsToRegularVideo.enabled");
		// Pick the first id-bearing Shorts anchor in the DOM: the feed also carries a bare `/shorts/`
		// shelf root, which has no video id to convert and must not be the click target.
		const href = await page.evaluate(() => {
			const anchors = Array.from(document.querySelectorAll('a[href^="/shorts/"]'));
			const withId = anchors.find((a) =>
				/^\/shorts\/[^/?#]+\/?$/.test(a.getAttribute("href") ?? "")
			);
			return withId?.getAttribute("href") ?? null;
		});
		expect(href, "home fixture should expose an id-bearing Shorts anchor").toBeTruthy();
		const clickedId = href!.match(/\/shorts\/([^/?#]+)/)?.[1];
		expect(clickedId).toBeTruthy();
		const anchor = page.locator(`a[href="${href}"]`).first();
		await anchor.scrollIntoViewIfNeeded();
		await anchor.click();
		await expectWatchUrl(page, clickedId!);
		await expect(page.locator("#movie_player video")).toBeAttached({ timeout: 30_000 });
		await expect(page.locator("#shorts-player")).toHaveCount(0);
	});

	test("second Shorts click after going home loads the clicked video, not the previous one", async ({
		page
	}) => {
		test.setTimeout(180_000);
		await navigateToPageType(page, home);
		await enableFeature(page, "convertShortsToRegularVideo.enabled");
		const firstId = await clickShortsAnchor(page);
		await expectPlayingVideo(page, firstId);
		// Back home in-page (logo link), then convert a different Short: the reused player must
		// load the newly clicked video rather than replaying the first one or erroring.
		await page.evaluate(() => {
			document.querySelector<HTMLAnchorElement>('a[href="/"]')?.click();
		});
		await expect
			.poll(
				() =>
					page.evaluate(() =>
						Array.from(document.querySelectorAll('a[href^="/shorts/"]')).some((a) =>
							/^\/shorts\/[^/?#]+\/?$/.test(a.getAttribute("href") ?? "")
						)
					),
				{ timeout: 30_000 }
			)
			.toBe(true);
		const secondId = await clickShortsAnchor(page, firstId);
		expect(secondId).not.toBe(firstId);
		await expectPlayingVideo(page, secondId);
	});
});
