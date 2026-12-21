import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/disableVideoPreviews/index.metadata";
import { expectBodyWithClass, expectBodyWithoutClass } from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { navigateToPageType, reloadPage } from "@/src/utils/_tests/navigation";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	expect,
	test,
	verifyDefaults,
	verifyLoadsAtDefaults,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence,
	verifyShippedDefaults
} from "@/tests/harness";

/**
 * Stated directly rather than read from __generated__/hideFeatureSelectors: that generator only
 * picks up directories prefixed "hide", and this feature is named for what it disables. Both
 * selectors mirror index.css.
 */
const bodyClass = "yte-disable-video-previews";
const previewContainerSelector = "#video-preview";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const { home, watch } = pageTypeRecord;

type PreviewState = {
	containerDisplay: null | string;
	playingVideos: number;
};

/**
 * Rests the pointer on the first home feed card's thumbnail - the hover that starts a preview
 * (probed: activation within ~1 s of the move). The card must be visible so the coordinates land
 * inside the viewport.
 */
async function hoverFirstHomeCard(page: Page): Promise<void> {
	const card = page.locator("ytd-rich-item-renderer").first();
	await card.waitFor({ state: "visible", timeout: 15000 });
	const box = await card.boundingBox();
	if (!box) throw new Error("home feed rendered no cards to hover");
	await page.mouse.move(box.x + box.width / 2, box.y + Math.min(80, box.height / 2), { steps: 5 });
}

/**
 * The preview overlay's visibility plus how many of its videos are currently playing - the two
 * halves of the effect: the container hidden (CSS) and nothing playing (the `play` pause).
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

test.describe("disableVideoPreviews", () => {
	const assertOn = async (page: Page) => {
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expect(page.locator(previewContainerSelector)).toHaveCSS("display", "none");
	};
	const assertOff = (page: Page) => expectBodyWithoutClass(page, bodyClass);
	const subject = { assertOff, assertOn };

	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults("disableVideoPreviews");
	});

	for (const pageType of testPages) {
		test(`loads ${pageType} cleanly at its defaults`, async ({ page }) => {
			await verifyLoadsAtDefaults(page, pageType);
		});

		test(`suppresses the preview overlay when enabled on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await enableFeature(page, "disableVideoPreviews.enabled");
			await assertOn(page);
		});

		test(`leaves the preview overlay alone by default on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});

		test(`persists after a full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "disableVideoPreviews", subject);
		});

		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "disableVideoPreviews", subject);
		});
	}

	test("raises no errors on a non-target page", async ({ page }) => {
		test.skip(nonTargetPage === undefined, "every page type belongs to this feature");
		if (!nonTargetPage) return;
		await verifyNonTargetSilence(page, nonTargetPage, "disableVideoPreviews", subject);
	});

	// --- Hover behaviour, on the surface where activation was probed live (home). ---
	// The control is what makes the effect meaningful: without it, "nothing plays" could just mean
	// the page never previews at all.

	test("plays the hover preview when the feature is off on home", async ({ page }) => {
		await navigateToPageType(page, home);
		await hoverFirstHomeCard(page);
		await expect
			.poll(() => readPreviewState(page).then((state) => state.playingVideos), { timeout: 15000 })
			.toBeGreaterThan(0);
		await expect(page.locator(previewContainerSelector)).not.toHaveCSS("display", "none");
	});

	test("does not play the hover preview when the feature is on on home", async ({ page }) => {
		await navigateToPageType(page, home);
		await enableFeature(page, "disableVideoPreviews.enabled");
		await assertOn(page);
		await hoverFirstHomeCard(page);
		// Hold the hover well past the ~1 s activation the control above proved, and assert the
		// overlay stays hidden with nothing playing for that whole window.
		const end = Date.now() + 5000;
		do {
			const state = await readPreviewState(page);
			expect(state.containerDisplay).toBe("none");
			expect(state.playingVideos).toBe(0);
			await page.waitForTimeout(500);
		} while (Date.now() < end);
	});

	test("restores the hover preview when the feature is turned off again on home", async ({
		page
	}) => {
		await navigateToPageType(page, home);
		await enableFeature(page, "disableVideoPreviews.enabled");
		await assertOn(page);
		await hoverFirstHomeCard(page);
		// Activation takes ~1 s (see the control test); give it the window, then read once.
		await page.waitForTimeout(2500);
		expect((await readPreviewState(page)).playingVideos).toBe(0);
		await disableFeature(page, "disableVideoPreviews.enabled");
		await assertOff(page);
		// A fresh card, a fresh hover: the global preview host starts over for the new pointer entry.
		const second = page.locator("ytd-rich-item-renderer").nth(1);
		const box = await second.boundingBox();
		if (!box) throw new Error("home feed rendered no second card to hover");
		await page.mouse.move(box.x + box.width / 2, box.y + Math.min(80, box.height / 2), {
			steps: 5
		});
		await expect
			.poll(() => readPreviewState(page).then((state) => state.playingVideos), { timeout: 15000 })
			.toBeGreaterThan(0);
	});

	test("keeps suppressing the hover preview after a full page reload on home", async ({ page }) => {
		await navigateToPageType(page, home);
		await enableFeature(page, "disableVideoPreviews.enabled");
		await assertOn(page);
		await reloadPage(page, home);
		await assertOn(page);
		await hoverFirstHomeCard(page);
		const end = Date.now() + 5000;
		do {
			expect((await readPreviewState(page)).playingVideos).toBe(0);
			await page.waitForTimeout(500);
		} while (Date.now() < end);
	});

	// --- Watch: the feature's runtime against preview videos YouTube itself places. ---
	// YouTube gates watch-page preview activation server-side: its watch-next response carries no
	// preview payload for this account, so no hover naturally starts one there (probed across
	// sidebar lockups, the up-next panel, chips, the in-feed ad lockup with the
	// enable_web_watch_next_imp_client gate forced, and the end screen; the element
	// animated-thumbnail-overlay-view-model never appears here either - its data is payload
	// gated). What can be pinned on watch is the feature's own behaviour against a preview
	// injected where each presentation puts one: inside the #video-preview overlay, inside the
	// hovered card's thumbnail, inside the card itself, and inside the animated-thumbnail
	// overlay host the user's watcher named (with its own shadow root).

	const fixtureVideoId = "yte-spec-preview-video";
	/** The animated-thumbnail overlay host from the user's session (#864). */
	const animatedFixtureId = "yte-spec-animated-overlay";
	/** Where the rail's card thumbnails live once the related section has rendered. */
	const thumbnailHostSelector =
		"#related yt-thumbnail-view-model, #related ytd-thumbnail, ytd-watch-next-secondary-results-renderer yt-thumbnail-view-model";
	/** The rail's video cards: hosts for the card-level fixture. */
	const cardHostSelector = "#related yt-lockup-view-model, #related ytd-compact-video-renderer";

	/**
	 * Builds (once per page) the silence WAV the fixtures play: a real, playable media (probed:
	 * currentTime advances), so the control below proves playback rather than a promise that
	 * never settles. A src-less video never errors but never advances either, and the main
	 * player's blob source fails on a second element and auto-pauses on error, which would
	 * false-pass the effect. The blob URL is cached on the page as `__yteSpecPreviewWav`.
	 */
	async function ensurePreviewWav(page: Page): Promise<void> {
		await page.evaluate(() => {
			const win = window as unknown as { __yteSpecPreviewWav?: string };
			if (win.__yteSpecPreviewWav) return;
			// 10 s of 8 kHz mono silence: long enough that the clip never ends mid-assertion.
			const rate = 8000;
			const n = rate * 10;
			const buffer = new ArrayBuffer(44 + n * 2);
			const view = new DataView(buffer);
			const write = (offset: number, text: string) => {
				for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
			};
			write(0, "RIFF");
			view.setUint32(4, 36 + n * 2, true);
			write(8, "WAVEfmt ");
			view.setUint32(16, 16, true);
			view.setUint16(20, 1, true);
			view.setUint16(22, 1, true);
			view.setUint32(24, rate, true);
			view.setUint32(28, rate * 2, true);
			view.setUint16(32, 2, true);
			view.setUint16(34, 16, true);
			write(36, "data");
			view.setUint32(40, n * 2, true);
			win.__yteSpecPreviewWav = URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
		});
	}

	/**
	 * Places a muted preview video in the given host and starts it (see ensurePreviewWav for the
	 * source choice). Returns the host found.
	 */
	async function injectPreviewVideo(
		page: Page,
		host: "card" | "overlay" | "thumbnail"
	): Promise<string> {
		// The rail renders a few seconds after load; wait for the host instead of racing it.
		// "attached", not the default "visible": #video-preview is a zero-size host at rest.
		const waitSelector =
			host === "overlay"
				? "#video-preview"
				: host === "card"
					? cardHostSelector
					: thumbnailHostSelector;
		await page.waitForSelector(waitSelector, { state: "attached", timeout: 20000 });
		await ensurePreviewWav(page);
		return page.evaluate(
			({ cardSel, id, thumbSel, where }) => {
				document.getElementById(id)?.remove();
				const target =
					where === "overlay"
						? document.querySelector("#video-preview")
						: where === "card"
							? document.querySelector(cardSel)
							: document.querySelector(thumbSel);
				if (!target) return "no-host";
				const win = window as unknown as { __yteSpecPreviewWav?: string };
				const { __yteSpecPreviewWav: src } = win;
				if (!src) return "no-src";
				const video = document.createElement("video");
				video.id = id;
				video.muted = true;
				video.src = src;
				target.appendChild(video);
				void video.play().catch(() => {});
				return where;
			},
			{
				cardSel: cardHostSelector,
				id: fixtureVideoId,
				thumbSel: thumbnailHostSelector,
				where: host
			}
		);
	}

	/** The fixture's playback position, or null when it is gone. */
	const fixtureTime = (page: Page) =>
		page.evaluate((id) => {
			const video = document.getElementById(id) as HTMLVideoElement | null;
			return video ? { paused: video.paused, time: video.currentTime } : null;
		}, fixtureVideoId);

	/** The animated fixture's shadow video state, or null when the host is gone. */
	const shadowFixtureState = (page: Page) =>
		page.evaluate((id) => {
			const host = document.getElementById(id);
			const video = host?.shadowRoot?.querySelector("video");
			return video ? { paused: video.paused, time: video.currentTime } : null;
		}, animatedFixtureId);

	/**
	 * Builds the animated-thumbnail overlay fixture the user's watcher named (#864): a bare host
	 * element of that name inside a rail card, carrying an open shadow root with a muted WAV
	 * video in it. The real element never appears in probe sessions (its data is server-payload
	 * gated), so this fixture is what pins both halves of the fix: the host hide (CSS reaches the
	 * light-DOM host, whatever renders inside goes with it) and the shadow pierce of the
	 * enable-time sweep (a `play` inside a shadow root is not composed - probed - so the
	 * document listener never sees it; the sweep queries the open root directly).
	 */
	async function injectAnimatedOverlayFixture(page: Page): Promise<string> {
		await page.waitForSelector(cardHostSelector, { state: "attached", timeout: 20000 });
		await ensurePreviewWav(page);
		return page.evaluate(
			({ cardSel, id }) => {
				document.getElementById(id)?.remove();
				const card = document.querySelector(cardSel);
				const win = window as unknown as { __yteSpecPreviewWav?: string };
				const { __yteSpecPreviewWav: src } = win;
				if (!card || !src) return "no-host";
				const host = document.createElement("animated-thumbnail-overlay-view-model");
				host.id = id;
				const shadow = host.attachShadow({ mode: "open" });
				const video = document.createElement("video");
				video.muted = true;
				video.src = src;
				shadow.appendChild(video);
				card.appendChild(host);
				void video.play().catch(() => {});
				return "ok";
			},
			{ cardSel: cardHostSelector, id: animatedFixtureId }
		);
	}

	test(`a preview video plays when the feature is off on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		// Control: with the feature off, nothing pauses a preview in any presentation.
		for (const host of ["card", "overlay", "thumbnail"] as const) {
			expect(await injectPreviewVideo(page, host), `watch page has no ${host} host`).toBe(host);
			await expect
				.poll(async () => (await fixtureTime(page))?.time ?? -1, { timeout: 5000 })
				.toBeGreaterThan(0);
		}
	});

	test(`stops and hides a preview video when the feature is on on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "disableVideoPreviews.enabled");
		await assertOn(page);
		// Overlay presentation: the play listener pauses it (the container is already hidden).
		expect(await injectPreviewVideo(page, "overlay")).toBe("overlay");
		await expect
			.poll(async () => (await fixtureTime(page))?.paused ?? null, { timeout: 5000 })
			.toBe(true);
		// Thumbnail presentation: paused by the listener AND hidden by the feature's CSS.
		expect(await injectPreviewVideo(page, "thumbnail")).toBe("thumbnail");
		await expect
			.poll(async () => (await fixtureTime(page))?.paused ?? null, { timeout: 5000 })
			.toBe(true);
		await expect(page.locator(`#${fixtureVideoId}`)).toHaveCSS("display", "none");
		// Card-level presentation (the recording's clip-to-thumbnail playback): paused AND hidden.
		expect(await injectPreviewVideo(page, "card")).toBe("card");
		await expect
			.poll(async () => (await fixtureTime(page))?.paused ?? null, { timeout: 5000 })
			.toBe(true);
		await expect(page.locator(`#${fixtureVideoId}`)).toHaveCSS("display", "none");
	});

	test(`an animated-thumbnail overlay host stays visible and its shadow video plays when the feature is off on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		expect(await injectAnimatedOverlayFixture(page)).toBe("ok");
		// Control: without the body class the host renders and its shadow video runs.
		await expect(page.locator(`#${animatedFixtureId}`)).not.toHaveCSS("display", "none");
		await expect
			.poll(async () => (await shadowFixtureState(page))?.time ?? -1, { timeout: 5000 })
			.toBeGreaterThan(0);
	});

	test(`an animated-thumbnail overlay host is hidden and its shadow video paused when the feature is on on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		// The fixture plays while the feature is still off, then the feature switches on: the
		// enable-time sweep pierces the open root and pauses it. `play` is not composed (probed),
		// so the document listener can never catch a shadow play; the CSS hide is what covers
		// anything that starts after the sweep.
		expect(await injectAnimatedOverlayFixture(page)).toBe("ok");
		await enableFeature(page, "disableVideoPreviews.enabled");
		await assertOn(page);
		// The host itself is hidden, so whatever renders inside it goes with it.
		await expect(page.locator(`#${animatedFixtureId}`)).toHaveCSS("display", "none");
		await expect
			.poll(async () => (await shadowFixtureState(page))?.paused ?? null, { timeout: 5000 })
			.toBe(true);
	});

	test(`hovering a related card starts no preview playback when the feature is on on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "disableVideoPreviews.enabled");
		await assertOn(page);
		// The natural-hover invariant: if YouTube's watch page ever does activate a preview for
		// this session (the payload is server-gated), nothing may play or show while enabled.
		const card = page
			.locator("#related yt-lockup-view-model, #related ytd-compact-video-renderer")
			.first();
		await card.waitFor({ state: "visible", timeout: 20000 });
		await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
		await page.waitForTimeout(500);
		const thumb = card.locator("yt-thumbnail-view-model, ytd-thumbnail, a#thumbnail").first();
		const box = await thumb.boundingBox();
		if (!box) throw new Error("watch page related card rendered no thumbnail to hover");
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
		const end = Date.now() + 5000;
		do {
			const state = await page.evaluate(() => {
				const loader = document.querySelector(
					"ytd-video-preview-loader .ytdVideoPreviewLoaderVideoPreviewContainer"
				);
				const container = document.querySelector("#video-preview");
				const playingVideos = Array.from(document.querySelectorAll("video")).filter(
					(video) => !video.paused && !video.closest("#movie_player")
				);
				const { length: nonMainPlaying } = playingVideos;
				return {
					containerDisplay: container ? getComputedStyle(container).display : null,
					loaderHidden: loader
						? String(loader.className).includes("ytdVideoPreviewLoaderHidden")
						: true,
					nonMainPlaying
				};
			});
			expect(state.containerDisplay, "the preview overlay must stay hidden").toBe("none");
			expect(state.loaderHidden, "the preview loader must never activate").toBe(true);
			expect(state.nonMainPlaying, "no preview video may play on watch").toBe(0);
			await page.waitForTimeout(500);
		} while (Date.now() < end);
	});
});
