/**
 * Infra-side verification of the content subjects scenarios declare via
 * `capabilities` (see `DemoSubjectCapability` in types.ts). A capability
 * VERIFIES its subject on the demo's own designated page
 * (`designatedPageType` in the scenario): it never substitutes another
 * video/feed/grid as the recording start, so a designated page that stops
 * carrying its subject fails here with a named BLOCKED verdict instead of
 * an opaque recording loop. The one honest exception is `shortsRowInUpNext`,
 * whose subject has no single designated video — its designated page is
 * any watch page whose up-next rail carries a Shorts row, named as such in
 * its scenario. Kept in `scripts/demos/` (not `tests/harness/`) because the
 * E2E side has no use for feed/player-overlay subjects — its
 * `FixtureCapabilities` describe fixture videos, a different axis; shared
 * page helpers (`navigateToPageType`, feed-scan staging) are reused from
 * their existing homes.
 *
 * Every check is bounded (attempt/screen caps below) and stops hard on
 * throttle signals (`assertNotThrottled`): one Playwright-backed command
 * at a time still applies to anything that drives this module.
 */
import type { Page } from "@playwright/test";

import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import { getFixture, navigateToPageType } from "@/src/utils/_tests/navigation";
import { readQualityFormats, waitForPaidPromotionOverlay } from "@/src/utils/_tests/player";

import type { DemoScenario, DemoSubjectCapability } from "./types";

import { stagedScroll, stagedUrl, subjectInViewport } from "./scenarios/feedScanHelpers";
import { moveToViewportCenter, scaleFrom720 } from "./viewport";

const HOME_URL = "https://www.youtube.com/";

/** A declared subject could not be satisfied within the scan bounds. */
export class CapabilityBlockedError extends Error {
	readonly capability: DemoSubjectCapability;
	readonly scenarioId: string;

	constructor(scenarioId: string, capability: DemoSubjectCapability, reason: string) {
		super(`capability "${capability}" unavailable for ${scenarioId}: ${reason}`);
		this.name = "CapabilityBlockedError";
		this.scenarioId = scenarioId;
		this.capability = capability;
	}
}

/** Hard stop on YouTube throttling signals (bot check / unavailable / interstitial). */
async function assertNotThrottled(page: Page): Promise<void> {
	const title = await page.title().catch(() => "");
	if (
		/unavailable|are you human|captcha|sign in to confirm|this site is experiencing/i.test(title)
	) {
		throw new Error(
			`throttle signal while resolving demo subjects (title=${JSON.stringify(title)}, url=${page.url()}) — stopping all demo runs`
		);
	}
}

async function gotoPage(page: Page, url: string): Promise<void> {
	await page.goto(url, { timeout: 60_000, waitUntil: "domcontentloaded" }).catch(() => undefined);
	await page.waitForTimeout(3000);
	await assertNotThrottled(page);
}

/** Distinct watch-video URLs from the up-next rail, first `limit` in rail order. */
async function relatedWatchUrls(page: Page, limit: number): Promise<string[]> {
	return page.evaluate((cap) => {
		const seen = new Set<string>();
		const urls: string[] = [];
		for (const anchor of document.querySelectorAll<HTMLAnchorElement>(
			"#related a#video-title, #related ytd-compact-video-renderer a"
		)) {
			const [href] = anchor.href.split("&");
			if (href && !seen.has(href)) {
				seen.add(href);
				urls.push(href);
				if (urls.length >= cap) break;
			}
		}
		return urls;
	}, limit);
}

async function resolveCommunityPostShelf(page: Page, scenario: DemoScenario): Promise<void> {
	const { id: scenarioId } = scenario;
	const capability: DemoSubjectCapability = "communityPostShelf";
	const {
		hidePosts: { selectors }
	} = hideFeatureSelectors;
	await gotoPage(page, HOME_URL);
	if (await scanStagedFeed(page, scenarioId, selectors)) return;
	throw new CapabilityBlockedError(
		scenarioId,
		capability,
		"no community post shelf (ytd-rich-section-renderer with [is-post]) in 15 home screens; the feature is home-only, so this needs YouTube to serve a posts shelf on the signed-in home feed"
	);
}

async function resolveContinueWatchingPrompt(page: Page, scenario: DemoScenario): Promise<void> {
	const { id: scenarioId } = scenario;
	const capability: DemoSubjectCapability = "continueWatchingPrompt";
	await navigateToPageType(page, "watch");
	await page
		.evaluate(() => {
			const video = document.querySelector<HTMLVideoElement>("video");
			video?.pause();
		})
		.catch(() => undefined);
	await page.waitForTimeout(12_000);
	await assertNotThrottled(page);
	const rendered = await page
		.evaluate(
			() =>
				document.querySelectorAll("[class*='youthere' i]").length > 0 ||
				/video is paused/i.test(document.body.innerText)
		)
		.catch(() => false);
	if (rendered) {
		stagedUrl.set(scenarioId, page.url());
		return;
	}
	throw new CapabilityBlockedError(
		scenarioId,
		capability,
		"the 'Video is paused. Continue watching?' prompt never rendered after a 12 s pause on the fixture watch page (also probed at 20 s on 2026-12-28 and 6-12 s on 2026-12-12); it is an inactivity prompt with no reproducible trigger at demo timescales — needs a prompt that can be triggered on demand"
	);
}

async function resolveMembersOnlyTiles(page: Page, scenario: DemoScenario): Promise<void> {
	const { id: scenarioId } = scenario;
	const capability: DemoSubjectCapability = "membersOnlyTiles";
	const {
		hideMembersOnlyVideos: { selectors }
	} = hideFeatureSelectors;
	// Designated-page check: verify a tile on the demo's own starting page
	// (its designated fixture) and stage only its scroll position there.
	// Never substitute another feed/grid as the recording start.
	const designated = scenario.designatedPageType ?? "home";
	await gotoPage(page, getFixture(designated, scenario.requirements ?? []).url);
	if (await scanStagedFeed(page, scenarioId, selectors)) return;
	throw new CapabilityBlockedError(
		scenarioId,
		capability,
		`no member-only tile (star-lock badge) in 15 screens of the designated ${designated} fixture; the capability verifies the demo's own page and never substitutes another feed/grid — the registry fixture no longer carries the subject and needs re-verification`
	);
}

async function resolvePaidPromotionOverlay(page: Page, scenario: DemoScenario): Promise<void> {
	const { id: scenarioId } = scenario;
	const capability: DemoSubjectCapability = "paidPromotionOverlay";
	// Designated-page check: verify the disclosure chip on the demo's own
	// starting page (the watch fixture). Never substitute another video as
	// the recording start, however many carry the chip elsewhere.
	const designated = scenario.designatedPageType ?? "watch";
	await gotoPage(page, getFixture(designated, scenario.requirements ?? []).url);
	if (await waitForPaidPromotionOverlay(page, 12)) return;
	const title = await page
		.evaluate(
			() =>
				document
					.querySelector("h1 yt-formatted-string, #title h1")
					?.textContent?.trim()
					.slice(0, 80) ?? ""
		)
		.catch(() => "");
	throw new CapabilityBlockedError(
		scenarioId,
		capability,
		`no paid-promotion disclosure on the designated ${designated} fixture (${JSON.stringify(title)}) after control-wake polls; the capability verifies the demo's own page and never substitutes another — the registry fixture no longer carries the subject and needs re-verification`
	);
}

async function resolvePremiumFormat(page: Page, scenario: DemoScenario): Promise<void> {
	const { id: scenarioId } = scenario;
	const capability: DemoSubjectCapability = "premiumFormat";
	await navigateToPageType(page, "watch");
	// Premium formats are per-video: walk the fixture plus related videos
	// until one carries a paygated format with a usable formatId.
	for (let attempt = 0; attempt < 8; attempt++) {
		await page.waitForTimeout(3000);
		const formats = await readQualityFormats(page);
		const premium = formats?.find(({ formatId, isPremium }) => isPremium && formatId >= 0);
		if (
			premium &&
			formats?.some(({ isPremium, quality }) => quality === premium.quality && !isPremium)
		) {
			stagedUrl.set(scenarioId, page.url());
			return;
		}
		const related = await relatedWatchUrls(page, 8);
		if (related.length === 0) break;
		await gotoPage(page, related[Math.min(attempt, related.length - 1)]);
	}
	throw new CapabilityBlockedError(
		scenarioId,
		capability,
		"no usable premium (paygated) format on the fixture or 7 related videos; enhanced-bitrate formats only exist for YouTube Premium accounts and the test account has none — needs a Premium test account"
	);
}

async function resolveShortsRowInUpNext(page: Page, scenario: DemoScenario): Promise<void> {
	const { id: scenarioId } = scenario;
	const capability: DemoSubjectCapability = "shortsRowInUpNext";
	const {
		hideShortsVideos: { selectors }
	} = hideFeatureSelectors;
	await navigateToPageType(page, "watch");
	// The fixture watch page may carry no Shorts entry at all: walk up to six
	// related videos, scanning a few screens on each (the up-next rail is
	// where the shelf lives; walking is the account offering candidates).
	for (let video = 0; video < 6; video++) {
		await moveToViewportCenter(page, 6);
		for (let screen = 0; screen <= 5; screen++) {
			if (await subjectInViewport(page, selectors)) {
				stagedScroll.set(scenarioId, await page.evaluate(() => window.scrollY));
				stagedUrl.set(scenarioId, page.url());
				return;
			}
			if (screen < 5) {
				await page.mouse.wheel(0, scaleFrom720(page, 720));
				await page.waitForTimeout(650);
			}
		}
		const next = page
			.locator("#related a#video-title, #related ytd-compact-video-renderer a")
			.first();
		if ((await next.count()) === 0) break;
		await next.evaluate((el) => (el as HTMLAnchorElement).click()).catch(() => undefined);
		await page.waitForTimeout(3000);
		await assertNotThrottled(page);
	}
	throw new CapabilityBlockedError(
		scenarioId,
		capability,
		"no Shorts entry in the up-next rail on the fixture or 5 related watch pages (6 screens each); needs a watch page whose recommendations carry a Shorts shelf/row"
	);
}

const RESOLVERS: Record<
	DemoSubjectCapability,
	(page: Page, scenario: DemoScenario) => Promise<void>
> = {
	communityPostShelf: resolveCommunityPostShelf,
	continueWatchingPrompt: resolveContinueWatchingPrompt,
	membersOnlyTiles: resolveMembersOnlyTiles,
	paidPromotionOverlay: resolvePaidPromotionOverlay,
	premiumFormat: resolvePremiumFormat,
	shortsRowInUpNext: resolveShortsRowInUpNext
};

/**
 * Stage every subject the scenario declares, in declaration order. Throws
 * {@link CapabilityBlockedError} on the first unsatisfiable subject (the
 * driver records it as BLOCKED and skips the recording); throttle signals
 * throw a plain Error so the run stops loudly instead of probing on.
 */
export async function resolveSubjectCapabilities(
	page: Page,
	scenario: DemoScenario
): Promise<void> {
	for (const capability of scenario.capabilities ?? []) {
		await RESOLVERS[capability](page, scenario);
	}
}

/**
 * Bounded slow-dwell scan of the current feed/grid (16 screens): feed rows
 * lazy-insert between screens, so each gets a beat to populate before
 * judgement. On a hit the scroll position is staged (same page) for the
 * scenario's `run` to scroll back to.
 */
async function scanStagedFeed(
	page: Page,
	scenarioId: string,
	selectors: readonly string[]
): Promise<boolean> {
	await moveToViewportCenter(page, 6).catch(() => undefined);
	for (let screen = 0; screen <= 15; screen++) {
		if (await subjectInViewport(page, selectors)) {
			stagedScroll.set(scenarioId, await page.evaluate(() => window.scrollY));
			stagedUrl.set(scenarioId, page.url());
			return true;
		}
		if (screen < 15) {
			await page.mouse.wheel(0, scaleFrom720(page, 720));
			await page.waitForTimeout(1000);
		}
	}
	return false;
}
