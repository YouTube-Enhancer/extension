import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/showExactUploadDate/index.metadata";
import { hasAuthState } from "@/src/utils/_tests/auth";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { spaNavigateToRelatedVideo } from "@/src/utils/_tests/navigation";
import {
	loginRequiredPages,
	resolveNonTargetPage,
	resolvePageTypes
} from "@/src/utils/_tests/utils";
import {
	enterPage,
	expect,
	test,
	verifyDefaults,
	verifyNavigationPersistence,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence
} from "@/tests/harness";

const featurePages = resolvePageTypes(metadata.dependencies?.includePages);
const { home, live, watch } = pageTypeRecord;
/**
 * The lifecycle battery runs on watch: its navigation helper (spaNavigateToRelatedVideo) is a
 * watch-page idiom, and "live" (the other includePages entry) has no reliable fixture stream.
 * Home gets dedicated card tests below, login-guarded like every other home spec here.
 */
const testPages = featurePages.filter((pageType) => pageType === watch);
/**
 * The remaining card surfaces get one test each (baseline dates present -> replaced ->
 * restored). Home keeps its own byte-identical card-line guard, the watch sidebar has its own
 * poll, and live rides the same watch-family pipeline but has no fixture guarantee
 * (enterPage skips when the channel is off air), so it is left to the every-feature sweep.
 */
const cardSurfacePages = featurePages.filter(
	(pageType) => pageType !== watch && pageType !== home && pageType !== live
);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const FEATURE_ID = "showExactUploadDate";
const ENABLED_KEY = `${FEATURE_ID}.enabled`;

const YEAR_PATTERN = /\b\d{4}\b/;

/**
 * Everything the assertions read, in one evaluate: which info-line layout is showing (animated
 * `#date-text` or static `#info` span), whether the feature's hide marker is on it, the text of
 * the span we inserted beside it, the date the page's own tooltip carries - re-derived here
 * independently of the feature, so `exactText === tooltipDate` proves the source wiring rather
 * than repeating the implementation's opinion back at it - plus how many card dates are still
 * relative versus already replaced (the card pipeline's observable on home and the sidebar).
 */
type DateState = {
	/** Card date spans we replaced (marker present, year-bearing text). */
	cardsExact: number;
	/** Card date spans still showing YouTube's relative text. */
	cardsRelative: number;
	/** The info-line hide marker exists somewhere in the document. */
	carrierHidden: boolean;
	/** Text of the visible span sitting where the date was, null when none is showing. */
	exactText: null | string;
	/** Its title attribute (the feature advertises the upload time there when meta agrees). */
	exactTitle: null | string;
	phase: "exact-showing" | "hidden-present" | "no-scope" | "not-ready" | "relative-showing";
	/** The date extracted from YouTube's own info-line tooltip, null when it is not rendered yet. */
	tooltipDate: null | string;
};

/**
 * Off: either a page without the info line (and with none of our card markers) or the watch
 * page showing YouTube's own relative date again, with no marker of ours left anywhere.
 */
async function assertOff(page: Page): Promise<void> {
	await expect
		.poll(
			async () => {
				const state = await readDateState(page);
				const infoLineRestored = state.phase === "relative-showing" || state.phase === "no-scope";
				return infoLineRestored && state.cardsExact === 0;
			},
			{
				message: "YouTube's own relative date never came back",
				timeout: 30_000
			}
		)
		.toBe(true);
	expect(
		await page.evaluate(
			() => document.querySelectorAll("[data-yte-upload-date-hidden], [data-yte-exact-date]").length
		),
		"a feature marker outlived the feature"
	).toBe(0);
}

/**
 * On (watch): YouTube's date carrier is hidden, our span sits in its slot showing exactly the
 * date the page's own tooltip carries (a year, never "ago"), and YouTube's relative text is
 * gone from view. The equality with tooltipDate is the point: it fails if the feature ever
 * writes a date the page did not put there, which is what a stale meta after SPA navigation
 * would produce.
 *
 * On (home, no info line): the card pipeline is the surface - every visible card date has been
 * fetched and replaced, leaving nothing relative behind.
 */
async function assertOn(page: Page): Promise<void> {
	await expect
		.poll(
			async () => {
				const state = await readDateState(page);
				if (state.phase === "no-scope") {
					// Relative must be empty (every visible date replaced) and at least one
					// replacement must exist - a sparse surface like channel_streams carries a
					// single video, so the count floor is 1, not a fixed number.
					return state.cardsExact >= 1 && state.cardsRelative === 0;
				}
				return (
					state.phase === "exact-showing" &&
					state.exactText !== null &&
					YEAR_PATTERN.test(state.exactText) &&
					!/ago/i.test(state.exactText) &&
					state.tooltipDate !== null &&
					state.exactText === state.tooltipDate
				);
			},
			{
				message: "the exact date never appeared (info line or cards)",
				timeout: 60_000
			}
		)
		.toBe(true);
}

/**
 * Every card's non-date text (channel, views), in document order. The scope guard compares
 * this before and after the swap: only date spans may change, everything else byte-identical.
 */
function cardLines(page: Page): Promise<string[][]> {
	return page.evaluate(() => {
		const RELATIVE = /^(?:Streamed\s+)?\d+\s*\S+\s+ago$/i;
		const YEAR = /\b\d{4}\b/;
		const HOSTS =
			"yt-lockup-view-model, ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-playlist-video-renderer, ytd-list-video-renderer, ytd-channel-video-player-renderer";
		const lines: string[][] = [];
		for (const host of document.querySelectorAll(HOSTS)) {
			const line = host.querySelector("[class*='MetadataRow']");
			if (!line) continue;
			const texts = [...line.querySelectorAll("span")]
				.map((span) => (span.textContent ?? "").trim())
				.filter((text) => text && !RELATIVE.test(text) && !YEAR.test(text));
			if (texts.length) lines.push(texts);
		}
		return lines;
	});
}

function readDateState(page: Page): Promise<DateState> {
	return page.evaluate(() => {
		const RELATIVE = /^(?:Streamed\s+)?\d+\s*\S+\s+ago$/i;
		const YEAR = /\b\d{4}\b/;
		const HOSTS =
			"yt-lockup-view-model, ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-playlist-video-renderer, ytd-list-video-renderer, ytd-channel-video-player-renderer";

		let cardsExact = 0;
		let cardsRelative = 0;
		for (const host of document.querySelectorAll(HOSTS)) {
			for (const span of host.querySelectorAll("span")) {
				const text = (span.textContent ?? "").trim();
				if (span.hasAttribute("data-yte-exact-date")) {
					if (YEAR.test(text)) cardsExact++;
				} else if (text && RELATIVE.test(text)) cardsRelative++;
			}
		}

		const scope = document.querySelector("ytd-watch-info-text");
		const hidden = document.querySelector("[data-yte-upload-date-hidden]");

		let tooltipDate: null | string = null;
		for (const tooltip of document.querySelectorAll(
			"ytd-watch-metadata tp-yt-paper-tooltip #tooltip"
		)) {
			const text = (tooltip.textContent ?? "").replace(/\s+/g, " ").trim();
			if (!text.includes("\u2022") || !YEAR.test(text)) continue;
			const parts = text
				.split("\u2022")
				.map((part) => part.trim())
				.filter(Boolean);
			tooltipDate =
				parts.length >= 2 && YEAR.test(parts[1] ?? "")
					? parts[1]
					: (parts.find((part) => YEAR.test(part)) ?? null);
			if (tooltipDate) break;
		}

		if (!scope) {
			return {
				cardsExact,
				cardsRelative,
				carrierHidden: !!hidden,
				exactText: null,
				exactTitle: null,
				phase: hidden ? "hidden-present" : "no-scope",
				tooltipDate
			} satisfies DateState;
		}

		const exact = hidden?.nextElementSibling ?? null;
		const exactVisible = !!exact && exact.getClientRects().length > 0;

		const animated = scope.querySelector<HTMLElement>("#date-text");
		const animatedRelative =
			!!animated &&
			(animated.textContent ?? "").trim() !== "" &&
			animated.getClientRects().length > 0;
		const line = scope.querySelector<HTMLElement>("#info");
		let staticRelative = false;
		if (line) {
			for (const el of line.querySelectorAll<HTMLElement>("span")) {
				const text = (el.textContent ?? "").trim();
				if (
					text &&
					RELATIVE.test(text) &&
					el.getClientRects().length > 0 &&
					!el.hasAttribute("data-yte-upload-date-hidden")
				) {
					staticRelative = true;
					break;
				}
			}
		}
		const relativeVisible = animatedRelative || staticRelative;

		let phase: DateState["phase"];
		if (hidden) phase = exactVisible && !relativeVisible ? "exact-showing" : "hidden-present";
		else phase = relativeVisible ? "relative-showing" : "not-ready";
		return {
			cardsExact,
			cardsRelative,
			carrierHidden: !!hidden,
			exactText: exactVisible ? (exact?.textContent ?? "").trim() : null,
			exactTitle: exactVisible ? (exact?.getAttribute("title") ?? null) : null,
			phase,
			tooltipDate
		} satisfies DateState;
	});
}

const subject = { assertOff, assertOn };

test.describe(FEATURE_ID, () => {
	for (const pageType of testPages) {
		test(`shows the exact upload date on ${pageType}`, async ({ page }) => {
			await enterPage(page, pageType);
			await enableFeature(page, ENABLED_KEY);
			await assertOn(page);
		});

		test(`does not touch the date by default on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});

		test(`persists after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, FEATURE_ID, subject);
		});

		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, FEATURE_ID, subject);
		});

		test(`shows the exact upload date after navigation on ${pageType}`, async ({ page }) => {
			await verifyNavigationPersistence(page, pageType, FEATURE_ID, subject, (navPage) =>
				spaNavigateToRelatedVideo(navPage)
			);
		});
	}

	test(`stays quiet on a page it does not target`, async ({ page }) => {
		await verifyNonTargetSilence(page, nonTargetPage!, FEATURE_ID, subject);
	});
});

test.describe(`${FEATURE_ID} cards`, () => {
	test(`renders relative card dates by default on ${home}`, async ({ page }) => {
		test.skip(!hasAuthState(), `${home} requires login`);
		await enterPage(page, home);
		const state = await readDateState(page);
		expect(
			state.cardsRelative,
			"the home feed rendered no relative card dates to control against"
		).toBeGreaterThan(0);
		expect(state.cardsExact).toBe(0);
	});

	test(`replaces card dates on ${home} without touching the rest of the card`, async ({ page }) => {
		test.skip(!hasAuthState(), `${home} requires login`);
		await enterPage(page, home);
		const before = await cardLines(page);
		expect(before.length, "no card metadata lines to compare").toBeGreaterThan(0);
		await enableFeature(page, ENABLED_KEY);
		await assertOn(page);
		// The scope guard: channel names and view counts must come back byte-identical; only
		// the date spans may have changed.
		expect(await cardLines(page)).toEqual(before);
	});

	test(`restores card dates on ${home} after disable`, async ({ page }) => {
		test.skip(!hasAuthState(), `${home} requires login`);
		await enterPage(page, home);
		await enableFeature(page, ENABLED_KEY);
		await assertOn(page);
		await disableFeature(page, ENABLED_KEY);
		await assertOff(page);
	});

	test(`replaces card dates on the watch sidebar recommendations`, async ({ page }) => {
		await enterPage(page, watch);
		await enableFeature(page, ENABLED_KEY);
		await assertOn(page);
		// Sidebar cards go through the same fetch pipeline as home; the info line above does not
		// wait for them, so they get their own poll.
		await expect
			.poll(async () => (await readDateState(page)).cardsExact, {
				message: "no sidebar card date was ever replaced",
				timeout: 60_000
			})
			.toBeGreaterThanOrEqual(1);
	});

	for (const pageType of cardSurfacePages) {
		test(`replaces card dates on ${pageType}`, async ({ page }) => {
			if (loginRequiredPages.includes(pageType)) {
				test.skip(!hasAuthState(), `${pageType} requires login`);
			}
			await enterPage(page, pageType);
			// Baseline: the surface must carry relative dates, or the test would pass vacuously.
			const baseline = await readDateState(page);
			expect(
				baseline.cardsRelative,
				`${pageType} rendered no relative card dates to replace`
			).toBeGreaterThan(0);
			await enableFeature(page, ENABLED_KEY);
			await assertOn(page);
			await disableFeature(page, ENABLED_KEY);
			await assertOff(page);
		});
	}
});
test.describe(`${FEATURE_ID} behaviour`, () => {
	test(`hover title carries the upload time when the meta describes the shown date`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await enableFeature(page, ENABLED_KEY);
		await assertOn(page);
		// Fresh hard load: meta[uploadDate] describes this video, so the consistency gate opens and
		// the hover title shows the time of day. After an SPA navigation the meta is stale and the
		// title is deliberately absent - asserting it here only pins the fresh-load half.
		await expect
			.poll(
				async () => {
					const state = await readDateState(page);
					return state.exactTitle !== null && YEAR_PATTERN.test(state.exactTitle);
				},
				{ message: "no upload-time title appeared on a fresh load", timeout: 20_000 }
			)
			.toBe(true);
	});
});
