import { readFileSync } from "fs";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { expect, test } from "@/tests/harness";

type SnippetEntry = {
	blurb: string;
	caveat: string;
	code: string;
	id: string;
	lastVerified: string;
	title: string;
};

const snippets = JSON.parse(
	readFileSync("src/features/customCSS/snippets.json", "utf8")
) as SnippetEntry[];

/**
 * Live verification for the Custom CSS snippet library. snippets.json (next
 * to the feature) is the single source of truth: this spec imports it and the
 * website builds its library page from the same file, so a snippet change
 * re-verifies here before it ships there. Each assertion reads computed
 * styles on a real watch/home fixture page with the Custom CSS feature
 * enabled, so a YouTube markup change that strands a selector fails here
 * instead of shipping a dead snippet. Chromium project only (see
 * playwright.config.ts): the signed-in auth profile is a Chromium persistent
 * profile a Firefox context cannot load.
 */
function snippetCode(id: string): string {
	const snippet = snippets.find((entry) => entry.id === id);
	if (!snippet) throw new Error(`snippet not found in snippets.json: ${id}`);
	return snippet.code;
}
const hideComments = snippetCode("hide-comments-on-watch-pages");

const dimWatched = snippetCode("dim-watched-videos-in-up-next");

const smallerWatchTitle = snippetCode("smaller-watch-page-title");

const hideVoiceSearchMic = snippetCode("hide-the-voice-search-microphone");

const hideMetadataLine = snippetCode("hide-the-views-and-date-line");

const oneLineTitles = snippetCode("one-line-video-titles");

const mutedThumbnails = snippetCode("muted-thumbnails-until-hover");

type HomeMetrics = {
	cardTitleFound: boolean;
	cardTitleWhiteSpace: null | string;
	metaDisplay: null | string;
	metaFound: boolean;
	micDisplay: null | string;
	thumbFilter: null | string;
	thumbFound: boolean;
};

type WatchMetrics = {
	commentsDisplay: null | string;
	commentsFound: boolean;
	micDisplay: null | string;
	panelDisplay: null | string;
	panelFound: boolean;
	unwatchedOpacity: null | string;
	watchedCount: number;
	watchedOpacity: null | string;
	watchTitleFontSize: null | string;
	watchTitleFound: boolean;
};

async function homeMetrics(page: import("@playwright/test").Page): Promise<HomeMetrics> {
	return page.evaluate(() => {
		const q = (s: string) => document.querySelector(s);
		const meta = q(
			"#metadata-line.ytd-video-meta-block, #metadata-line.ytd-grid-video-renderer, .ytContentMetadataViewModelMetadataRow"
		);
		const cardTitle = q("#video-title, a#video-title-link, .ytLockupMetadataViewModelTitle");
		const thumb = q("ytd-thumbnail img, yt-thumbnail-view-model img");
		const mic = q("ytd-masthead #voice-search-button.ytd-masthead");
		return {
			cardTitleFound: !!cardTitle,
			cardTitleWhiteSpace: cardTitle ? getComputedStyle(cardTitle).whiteSpace : null,
			metaDisplay: meta ? getComputedStyle(meta).display : null,
			metaFound: !!meta,
			micDisplay: mic ? getComputedStyle(mic).display : null,
			thumbFilter: thumb ? getComputedStyle(thumb).filter : null,
			thumbFound: !!thumb
		};
	});
}

async function watchMetrics(page: import("@playwright/test").Page): Promise<WatchMetrics> {
	return page.evaluate(() => {
		const q = (s: string) => document.querySelector(s);
		const display = (el: Element | null) => (el ? getComputedStyle(el).display : null);
		const watchedSelector =
			"ytd-watch-next-secondary-results-renderer yt-lockup-view-model:has(.ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment)";
		const watched = q(watchedSelector);
		const unwatched = q(
			"ytd-watch-next-secondary-results-renderer yt-lockup-view-model:not(:has(.ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment))"
		);
		const watchTitle = q(
			".title.ytd-video-primary-info-renderer yt-formatted-string.ytd-video-primary-info-renderer"
		);
		return {
			commentsDisplay: display(q("ytd-comments.ytd-watch-flexy")),
			commentsFound: !!q("ytd-comments.ytd-watch-flexy"),
			micDisplay: display(q("ytd-masthead #voice-search-button.ytd-masthead")),
			panelDisplay: display(
				q(
					'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"]'
				)
			),
			panelFound: !!q(
				'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"]'
			),
			unwatchedOpacity: unwatched ? getComputedStyle(unwatched).opacity : null,
			watchedCount: document.querySelectorAll(watchedSelector).length,
			watchedOpacity: watched ? getComputedStyle(watched).opacity : null,
			watchTitleFontSize: watchTitle ? getComputedStyle(watchTitle).fontSize : null,
			watchTitleFound: !!watchTitle
		};
	});
}

test.describe("customCSS snippet library", () => {
	test("snippets contain no external-resource or script CSS", () => {
		// Published snippets run on users' YouTube pages, so they must stay
		// self-contained declarations: no url()/@import (the exfiltration and
		// phone-home vector) and no script-execution remnants.
		const banned = /\burl\s*\(|@import|expression\s*\(|javascript\s*:|-moz-binding|behavior\s*:/i;
		for (const snippet of snippets) expect(snippet.code, snippet.id).not.toMatch(banned);
	});

	test("watch page snippets take effect", async ({ page }) => {
		test.setTimeout(180_000);
		await navigateToPageType(page, "watch");
		await setOption(
			page,
			"customCSS.code",
			hideComments + dimWatched + smallerWatchTitle + hideVoiceSearchMic
		);
		await enableFeature(page, "customCSS.enabled");
		await expect(page.locator("#yte-custom-css")).toHaveCount(1);
		await expect.poll(async () => (await watchMetrics(page)).watchTitleFontSize).toBe("16px");
		const m = await watchMetrics(page);
		expect(m.watchTitleFound).toBe(true);
		expect(m.micDisplay).toBe("none");
		if (m.commentsFound) expect(m.commentsDisplay).toBe("none");
		if (m.panelFound) expect(m.panelDisplay).toBe("none");
		test.skip(
			m.watchedCount === 0,
			"no watched-progress rows in up next (needs a signed-in profile with watch history)"
		);
		expect(m.watchedOpacity).toBe("0.55");
		expect(m.unwatchedOpacity).toBe("1");
	});

	test("home page snippets take effect", async ({ page }) => {
		test.setTimeout(180_000);
		await navigateToPageType(page, "home");
		await setOption(
			page,
			"customCSS.code",
			hideMetadataLine + oneLineTitles + hideVoiceSearchMic + mutedThumbnails
		);
		await enableFeature(page, "customCSS.enabled");
		await expect(page.locator("#yte-custom-css")).toHaveCount(1);
		await expect.poll(async () => (await homeMetrics(page)).cardTitleWhiteSpace).toBe("nowrap");
		const m = await homeMetrics(page);
		expect(m.cardTitleFound).toBe(true);
		expect(m.micDisplay).toBe("none");
		expect(m.metaFound).toBe(true);
		expect(m.metaDisplay).toBe("none");
		expect(m.thumbFound).toBe(true);
		expect(m.thumbFilter).toContain("saturate(0.65)");
	});
});
