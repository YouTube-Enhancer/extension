import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/showControlsWhileScrubbing/index.metadata";
import { expectBodyWithClass, expectBodyWithoutClass } from "@/src/utils/_tests/assertions";
import { hasAuthState } from "@/src/utils/_tests/auth";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature, setFeatureValue } from "@/src/utils/_tests/features";
import { spaNavigateBack, spaNavigateToHome } from "@/src/utils/_tests/navigation";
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
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence,
	verifyShippedDefaults
} from "@/tests/harness";

// Both values mirror index.css; the factory derives the class from the feature id.
const bodyClass = "yte-show-controls-while-scrubbing";
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const { home, watch } = pageTypeRecord;

type ScrubState = {
	/** Computed opacity of `.ytp-chrome-bottom`; null when the chrome container is absent. */
	chromeOpacity: null | string;
	/** Computed opacity of `.ytp-chrome-controls` (the row wrapper YouTube fades on seek). */
	controlsOpacity: null | string;
	/** Whether `#movie_player` carries YouTube's `seeking-mode` class (an active scrub). */
	seekingMode: boolean;
};

/**
 * Grabs the timeline like a viewer would: a stepped approach (a teleport produces no hover
 * state), a real press, and a couple of pixels of drag, because the probe showed it is the
 * mousedown-drag that engages `seeking-mode`, and a genuine scrub has to be engaged for the
 * assertions below to mean anything. Leaves the button held and waits `waitMs` so the caller
 * reads the opacity at a fixed point in YouTube's fade.
 */
async function grabProgressBar(page: Page, waitMs = 200): Promise<void> {
	const box = await page.locator(".ytp-progress-bar").boundingBox();
	if (!box) throw new Error("the progress bar has no box to grab");
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await page.mouse.move(x, y, { steps: 5 });
	await page.mouse.down();
	await page.mouse.move(x + 4, y, { steps: 2 });
	await page.waitForTimeout(waitMs);
}

async function readScrubState(page: Page): Promise<ScrubState> {
	return page.evaluate(() => {
		const chrome = document.querySelector(".ytp-chrome-bottom");
		const controls = document.querySelector(".ytp-chrome-controls");
		const player = document.getElementById("movie_player");
		return {
			chromeOpacity: chrome ? getComputedStyle(chrome).opacity : null,
			controlsOpacity: controls ? getComputedStyle(controls).opacity : null,
			seekingMode: player?.classList.contains("seeking-mode") ?? false
		};
	});
}

/** Releases the held button so no later interaction inherits a stuck scrub. */
async function releaseProgressBar(page: Page): Promise<void> {
	await page.mouse.up();
}

/**
 * Drives the player into the exact state the issue reports: a playing video whose control row
 * has faded out, with the pointer parked away from the player so YouTube's idle timer stays
 * satisfied. An ad is waited out first because ads hold the chrome visible and would make every
 * opacity reading below meaningless (same wait videoHistory.spec.ts uses).
 */
async function waitForControlsToHideWhilePlaying(page: Page): Promise<void> {
	await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
	// Reveal the controls first so the play button can be reached, then start playback:
	// YouTube only fades the controls out while the video is actually playing.
	const playerBox = await page.locator("#movie_player").boundingBox();
	if (playerBox) {
		await page.mouse.move(playerBox.x + playerBox.width / 2, playerBox.y + playerBox.height / 2, {
			steps: 4
		});
	}
	await page.waitForTimeout(300);
	const paused = await page.evaluate(
		() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? true
	);
	if (paused) await page.locator("button.ytp-play-button").click();
	// Park the pointer off the player (the masthead corner), then wait for YouTube to fade the row out.
	await page.mouse.move(5, 5);
	await expect
		.poll(
			() =>
				page.evaluate(() => {
					const player = document.getElementById("movie_player");
					const chrome = document.querySelector(".ytp-chrome-bottom");
					if (!player || !chrome) return false;
					return (
						player.classList.contains("ytp-autohide") &&
						Number(getComputedStyle(chrome).opacity) < 0.05
					);
				}),
			{ timeout: 8000 }
		)
		.toBe(true);
}

test.describe("showControlsWhileScrubbing", () => {
	const assertOn = (page: Page) => expectBodyWithClass(page, bodyClass, { timeout: 15000 });
	const assertOff = (page: Page) => expectBodyWithoutClass(page, bodyClass, { timeout: 15000 });
	const subject = { assertOff, assertOn };

	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults("showControlsWhileScrubbing");
	});

	for (const pageType of testPages) {
		test(`applies the body class on ${pageType}`, async ({ page }) => {
			await enterPage(page, pageType);
			await enableFeature(page, "showControlsWhileScrubbing.enabled");
			await assertOn(page);
		});
		test(`applies nothing at its defaults on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});
		test(`persists after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "showControlsWhileScrubbing", subject);
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "showControlsWhileScrubbing", subject);
		});
	}

	// The behavior gates. Each one can fail without the feature: the OFF case proves YouTube
	// really does leave the chrome hidden through a scrub, the ON case proves the CSS forces it
	// back, and the seeking-mode reading proves a real scrub was engaged rather than a hover.
	test(`leaves the chrome hidden while dragging the timeline by default on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await waitForControlsToHideWhilePlaying(page);
		await grabProgressBar(page);
		const { chromeOpacity, seekingMode } = await readScrubState(page);
		await releaseProgressBar(page);
		expect(seekingMode, "a real scrub must be engaged for this reading to mean anything").toBe(
			true
		);
		expect(chromeOpacity, "the chrome container must exist to be measured").not.toBeNull();
		// Stock behavior after the scrub: parked away from the player, the chrome autohides
		// again on its own. (The December 2026 sample point this used to assert - still hidden
		// 200ms into the grab - no longer discriminates: YouTube's fade-in on hover now completes
		// inside it, verified failing on the pre-fix code too.)
		await page.mouse.move(5, 5);
		await expect
			.poll(async () => Number((await readScrubState(page)).chromeOpacity), { timeout: 10000 })
			.toBeLessThan(0.05);
	});

	test(`forces the chrome visible while dragging the timeline when enabled on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await assertOn(page);
		await waitForControlsToHideWhilePlaying(page);
		await grabProgressBar(page);
		const { chromeOpacity, seekingMode } = await readScrubState(page);
		await releaseProgressBar(page);
		expect(seekingMode, "a real scrub must be engaged for this reading to mean anything").toBe(
			true
		);
		// Same probe point as the default-off case above: stock YouTube is still at opacity 0
		// down+200ms, so exactly "1" can only come from the feature's !important rule.
		expect(chromeOpacity).toBe("1");
	});

	// Keyboard seeking engages neither CSS selector above: stock YouTube shows the chrome on the
	// keypress and autohides it again about 3s later (probe, Dec 2026), mid-navigation. The
	// feature's keydown class must hold it past that point, and disabling must drop it at once.
	test(`keeps the chrome visible while seeking with arrow keys when enabled on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await assertOn(page);
		await waitForControlsToHideWhilePlaying(page);
		await page.keyboard.press("ArrowRight");
		await page.waitForTimeout(300);
		await page.keyboard.press("ArrowRight");
		// 2.4s after the last press: stock chrome is already fading/hidden here, and the
		// feature's keyboard class (which stock never carries) is what holds it at opacity 1.
		await page.waitForTimeout(2400);
		await expect(page.locator("body")).toHaveClass(/yte-show-controls-while-scrubbing-keyboard/);
		const { chromeOpacity } = await readScrubState(page);
		expect(chromeOpacity).toBe("1");
		await disableFeature(page, "showControlsWhileScrubbing.enabled");
		await expect(page.locator("body")).not.toHaveClass(
			/yte-show-controls-while-scrubbing-keyboard/
		);
	});

	// Paused frame-by-frame navigation is the reporter's actual flow (#1534 follow-up): stock
	// autohides the whole control row a few seconds after an arrow press even while paused, and
	// in Firefox the row does not even reappear on the press. The session must last past any
	// fixed hold, until playback resumes.
	test(`keeps the control row visible while arrow-seeking paused on ${watch}`, async ({ page }) => {
		await enterPage(page, watch);
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await assertOn(page);
		await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
		await page.keyboard.press("t");
		await expect
			.poll(
				async () =>
					page.evaluate(() =>
						document.querySelector("ytd-watch-flexy, ytd-watch-grid")?.hasAttribute("theater")
					),
				{ timeout: 10000 }
			)
			.toBe(true);
		const readPaused = () =>
			page.evaluate(
				() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
			);
		if (!(await readPaused())) await page.locator("button.ytp-play-button").click();
		await expect.poll(readPaused, { timeout: 10000 }).toBe(true);
		await page.mouse.move(5, 5);
		await expect
			.poll(
				async () => {
					const { chromeOpacity } = await readScrubState(page);
					return chromeOpacity === null ? 1 : Number(chromeOpacity);
				},
				{ timeout: 15000 }
			)
			.toBeLessThan(0.05);
		await page.keyboard.press("ArrowRight");
		await page.waitForTimeout(400);
		const timeAfterFirst = await page.evaluate(
			() => document.querySelector<HTMLVideoElement>("#movie_player video")?.currentTime ?? -1
		);
		// Immediate read, no poll: YouTube fades `.ytp-chrome-controls` to 0 for about a second
		// after the press while the container already reads 1 - the forced rule must cover it.
		expect((await readScrubState(page)).controlsOpacity).toBe("1");
		// Past both stock autohide (~3s) and any fixed hold: still up, whole row included.
		await page.waitForTimeout(4000);
		await expect(page.locator("body")).toHaveClass(/yte-show-controls-while-scrubbing-keyboard/);
		expect((await readScrubState(page)).chromeOpacity).toBe("1");
		await page.keyboard.press("ArrowRight");
		await expect
			.poll(
				async () =>
					page.evaluate(
						() => document.querySelector<HTMLVideoElement>("#movie_player video")?.currentTime ?? -1
					),
				{ timeout: 10000 }
			)
			.toBeGreaterThan(timeAfterFirst + 4);
		// Resuming playback ends the paused session.
		await page.keyboard.press("k");
		await expect(page.locator("body")).not.toHaveClass(
			/yte-show-controls-while-scrubbing-keyboard/,
			{
				timeout: 10000
			}
		);
	});

	// customSeekDuration's document-capture keydown calls stopImmediatePropagation: registered
	// first (enabled first here), it would starve a document-level listener of ours entirely.
	// Ours is on window capture, which always precedes document handlers.
	test(`keeps controls visible arrow-seeking paused with customSeekDuration enabled first on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await enableFeature(page, "customSeekDuration.enabled");
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await assertOn(page);
		await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
		await page.keyboard.press("t");
		await expect
			.poll(
				async () =>
					page.evaluate(() =>
						document.querySelector("ytd-watch-flexy, ytd-watch-grid")?.hasAttribute("theater")
					),
				{ timeout: 10000 }
			)
			.toBe(true);
		const readPaused = () =>
			page.evaluate(
				() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
			);
		if (!(await readPaused())) await page.locator("button.ytp-play-button").click();
		await expect.poll(readPaused, { timeout: 10000 }).toBe(true);
		await page.mouse.move(5, 5);
		await expect
			.poll(
				async () => {
					const { chromeOpacity } = await readScrubState(page);
					return chromeOpacity === null ? 1 : Number(chromeOpacity);
				},
				{ timeout: 15000 }
			)
			.toBeLessThan(0.05);
		await page.keyboard.press("ArrowRight");
		await expect(page.locator("body")).toHaveClass(/yte-show-controls-while-scrubbing-keyboard/, {
			timeout: 10000
		});
		// Poll: the forced opacity still transitions up from the hidden value.
		await expect
			.poll(async () => (await readScrubState(page)).chromeOpacity, { timeout: 10000 })
			.toBe("1");
	});

	// YouTube's native hold-to-boost: press-and-hold on the video plays at 2x under
	// `ytp-unified-seek-hide-controls`, which fades the row wrapper to opacity 0 for the hold.
	test(`keeps the control row visible during native hold-to-boost on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await assertOn(page);
		await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
		const readPaused = () =>
			page.evaluate(
				() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
			);
		if (await readPaused()) await page.keyboard.press("k");
		await expect.poll(readPaused, { timeout: 10000 }).toBe(false);
		const readRate = () =>
			page.evaluate(
				() => document.querySelector<HTMLVideoElement>("#movie_player video")?.playbackRate ?? null
			);
		const box = await page.locator("#movie_player").boundingBox();
		if (!box) throw new Error("the player has no box to hold");
		await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.45, { steps: 3 });
		await page.mouse.down();
		try {
			await expect.poll(readRate, { timeout: 10000 }).toBe(2);
			await expect(page.locator("#movie_player")).toHaveClass(/ytp-unified-seek-hide-controls/);
			const { chromeOpacity, controlsOpacity } = await readScrubState(page);
			expect(chromeOpacity).toBe("1");
			expect(controlsOpacity).toBe("1");
			// Past YouTube's autohide point (~2.5s into the hold): the container gets inline
			// `display: none` while computed opacity still reads 1 under the opacity rule, so
			// only a visibility (not opacity) assertion catches the chrome actually vanishing
			// (Dec 2026 user report, hold-speed feature off).
			await page.waitForTimeout(3000);
			await expect(page.locator(".ytp-chrome-bottom")).toBeVisible();
			await expect(page.locator(".ytp-chrome-controls")).toBeVisible();
		} finally {
			await page.mouse.up();
		}
		await expect.poll(readRate, { timeout: 10000 }).toBe(1);
	});

	// Coexistence with the custom press-and-hold feature: while its hold is on screen the chrome
	// stays up even if YouTube drops its unified-seek classes mid-hold (browser-dependent), keyed
	// on the hold feature's body class instead. The class strip below simulates that drop; the
	// only rule left matching is the coexistence one.
	test(`keeps the control row visible during a custom hold even without unified-seek classes on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await enableFeature(page, "playbackHoldSpeed.enabled");
		await setFeatureValue(page, "playbackHoldSpeed.holdSpeed", 3.5);
		await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
		const readPaused = () =>
			page.evaluate(
				() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
			);
		if (await readPaused()) await page.keyboard.press("k");
		await expect.poll(readPaused, { timeout: 10000 }).toBe(false);
		const readRate = () =>
			page.evaluate(
				() => document.querySelector<HTMLVideoElement>("#movie_player video")?.playbackRate ?? null
			);
		const box = await page.locator("#movie_player").boundingBox();
		if (!box) throw new Error("the player has no box to hold");
		await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.45, { steps: 3 });
		await page.mouse.down();
		try {
			await expect.poll(readRate, { timeout: 10000 }).toBe(3.5);
			const { chromeOpacity, controlsOpacity } = await readScrubState(page);
			expect(chromeOpacity).toBe("1");
			expect(controlsOpacity).toBe("1");
			// Simulate YouTube dropping its unified-seek session mid-hold (and autohide engaging):
			// strip the session classes every poll and require the chrome still up after a fade
			// window with none of them back - only the coexistence rule (keyed on the hold
			// feature's body class) can satisfy that.
			await expect
				.poll(
					async () => {
						await page.evaluate(() => {
							const player = document.getElementById("movie_player");
							player?.classList.remove(
								"ytp-unified-seek-active",
								"ytp-unified-seek-hide-controls",
								"ytp-unified-seek-growing",
								"ytp-unified-seek-revealed",
								"seeking-mode",
								"ytp-progress-bar-hover"
							);
							player?.classList.add("ytp-autohide");
						});
						await page.waitForTimeout(400);
						const now = await page.evaluate(() => {
							const player = document.getElementById("movie_player");
							const chrome = document.querySelector(".ytp-chrome-bottom");
							const controls = document.querySelector(".ytp-chrome-controls");
							return {
								chromeOpacity: chrome ? getComputedStyle(chrome).opacity : null,
								controlsOpacity: controls ? getComputedStyle(controls).opacity : null,
								hasUnified: player?.classList.contains("ytp-unified-seek-hide-controls") ?? false,
								seekingMode: player?.classList.contains("seeking-mode") ?? false
							};
						});
						return !now.hasUnified &&
							!now.seekingMode &&
							now.chromeOpacity === "1" &&
							now.controlsOpacity === "1"
							? "1"
							: "0";
					},
					{ timeout: 10000 }
				)
				.toBe("1");
		} finally {
			await page.mouse.up();
		}
		await expect.poll(readRate, { timeout: 10000 }).toBe(1);
		await disableFeature(page, "playbackHoldSpeed.enabled");
	});

	// Same guarantee for the speed drag gesture: a press-and-drag on the video surface (the
	// gesture feature's interaction) keeps the chrome up even with YouTube's session classes
	// stripped - the pointer-session class is what holds it.
	test(`keeps the control row visible during a speed-gesture drag even without unified-seek classes on ${watch}`, async ({
		page
	}) => {
		await enterPage(page, watch);
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await enableFeature(page, "playbackSpeedBoostGesture.enabled");
		await expect(page.locator("#movie_player.ad-showing")).toHaveCount(0, { timeout: 60_000 });
		const readPaused = () =>
			page.evaluate(
				() => document.querySelector<HTMLVideoElement>("#movie_player video")?.paused ?? null
			);
		if (await readPaused()) await page.keyboard.press("k");
		await expect.poll(readPaused, { timeout: 10000 }).toBe(false);
		const readRate = () =>
			page.evaluate(
				() => document.querySelector<HTMLVideoElement>("#movie_player video")?.playbackRate ?? null
			);
		const baseline = await readRate();
		const box = await page.locator("#movie_player").boundingBox();
		if (!box) throw new Error("the player has no box to drag on");
		const startX = box.x + box.width * 0.4;
		const y = box.y + box.height * 0.45;
		await page.mouse.move(startX, y, { steps: 3 });
		await page.mouse.down();
		try {
			await page.mouse.move(startX + 120, y, { steps: 10 });
			await expect.poll(readRate, { timeout: 10000 }).toBeGreaterThan(baseline ?? 1);
			await expect
				.poll(
					async () => {
						await page.evaluate(() => {
							const player = document.getElementById("movie_player");
							player?.classList.remove(
								"ytp-unified-seek-active",
								"ytp-unified-seek-hide-controls",
								"ytp-unified-seek-growing",
								"ytp-unified-seek-revealed",
								"seeking-mode",
								"ytp-progress-bar-hover"
							);
							player?.classList.add("ytp-autohide");
						});
						await page.waitForTimeout(400);
						const now = await page.evaluate(() => {
							const player = document.getElementById("movie_player");
							const chrome = document.querySelector(".ytp-chrome-bottom");
							const controls = document.querySelector(".ytp-chrome-controls");
							return {
								chromeOpacity: chrome ? getComputedStyle(chrome).opacity : null,
								controlsOpacity: controls ? getComputedStyle(controls).opacity : null,
								hasUnified: player?.classList.contains("ytp-unified-seek-hide-controls") ?? false,
								seekingMode: player?.classList.contains("seeking-mode") ?? false
							};
						});
						return !now.hasUnified &&
							!now.seekingMode &&
							now.chromeOpacity === "1" &&
							now.controlsOpacity === "1"
							? "1"
							: "0";
					},
					{ timeout: 10000 }
				)
				.toBe("1");
		} finally {
			await page.mouse.up();
		}
		await expect.poll(readRate, { timeout: 10000 }).toBe(baseline);
		await disableFeature(page, "playbackSpeedBoostGesture.enabled");
	});

	// The includePages gate re-evaluates on yt-navigate hooks: leaving watch drops the class,
	// returning restores it, no document load either way.
	test(`keeps the body class across SPA navigation on ${watch}`, async ({ page }) => {
		test.skip(
			!hasAuthState() && loginRequiredPages.includes(home),
			`the in-page hop lands on ${home}, which requires login`
		);
		await enterPage(page, watch);
		await enableFeature(page, "showControlsWhileScrubbing.enabled");
		await assertOn(page);
		await spaNavigateToHome(page);
		await assertOff(page);
		await spaNavigateBack(page, watch);
		await assertOn(page);
	});

	test("raises no errors on a non-target page", async ({ page }) => {
		test.skip(nonTargetPage === undefined, "every page type belongs to this feature");
		// Home (chosen over the derived channel_home because it is the hop the SPA test above
		// lands on) is login-required, so the same guard the other home hops carry applies.
		test.skip(!hasAuthState() && loginRequiredPages.includes(home), `${home} requires login`);
		await verifyNonTargetSilence(page, home, "showControlsWhileScrubbing", subject);
	});
});
