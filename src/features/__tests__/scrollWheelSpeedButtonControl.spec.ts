import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/scrollWheelSpeedButtonControl/index.metadata";
import {
	expectFeatureButtonToBeFalsy,
	expectFeatureButtonToBeTruthy,
	expectToStay
} from "@/src/utils/_tests/assertions";
import { pageTypeRecord, placementRecord } from "@/src/utils/_tests/constants";
import {
	clickFeatureButton,
	disableFeature,
	enableFeature,
	setOption
} from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { hasPaintedPixels, OSD_SELECTOR } from "@/src/utils/_tests/osd";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { getCurrentSpeed, setValueOnYouTubePlayer } from "@/src/utils/_tests/player";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	expect,
	test,
	verifyLoadsAtDefaults,
	verifyNonTargetSilence,
	verifyReloadPersistence,
	verifyShippedDefaults
} from "@/tests/harness";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const { watch } = pageTypeRecord;
const { left } = placementRecord;
const increaseButtonId = "yte-feature-increasePlaybackSpeedButton-button";
const decreaseButtonId = "yte-feature-decreasePlaybackSpeedButton-button";
const resetButtonId = "yte-feature-resetPlaybackSpeedButton-button";
const speed = 1.0;
const step = 0.25;
/** One mouse notch in wheel pixels; the shared stepper calibrates the first event to exactly one step. */
const NOTCH = 100;

/**
 * A stand-in for #661's reset button: the click tests keep playbackSpeedButtons off, so the
 * observation rule is exercised on its own instead of racing #661's own click handler (both
 * resolve to the same target, but this keeps the assertion single-path). The handler keys on
 * the element id at event time, so a synthetic element exercises the real path.
 */
async function addResetButton(page: Page) {
	await page.evaluate((id) => {
		const button = document.createElement("button");
		button.id = id;
		button.textContent = "Reset speed";
		document.body.append(button);
	}, resetButtonId);
}

async function clickResetButton(page: Page) {
	await page.evaluate((id) => document.getElementById(id)?.click(), resetButtonId);
}

/** Enables the hover targets - playbackSpeedButtons' +/- buttons - and pins them to the left controls. */
async function enableSpeedButtons(page: Page) {
	await setOption(page, "playbackSpeedButtons.speed", step);
	await setOption(page, "playbackSpeedButtons.button.placement", left);
	await enableFeature(page, "playbackSpeedButtons.button.enabled");
	await expectFeatureButtonToBeTruthy(page, increaseButtonId);
	await expectFeatureButtonToBeTruthy(page, decreaseButtonId);
}

async function expectSpeed(page: Page, expected: number, timeout = 5000) {
	await expect
		.poll(async () => getCurrentSpeed(page, watch), { intervals: [200], timeout })
		.toBe(expected);
}

async function setupWatch(page: Page) {
	await navigateToPageType(page, watch);
	await enableSpeedButtons(page);
}

/**
 * Hovers the named speed button and scrolls the wheel for real: `page.mouse.wheel` dispatches at
 * the pointer position, so the event's target is whatever is actually under the cursor. The
 * elementFromPoint assertion probes the live DOM first and fails with the button's name instead
 * of letting a hidden-controls hover silently wheel over the video instead.
 */
async function wheelOverButton(page: Page, buttonId: string, direction: "down" | "up") {
	await ensurePlayerControlsVisible(page, watch);
	const button = page.locator(`#${buttonId}`);
	await expect(button).toBeAttached();
	await expect
		.poll(async () => (await button.boundingBox()) !== null, { timeout: 10_000 })
		.toBe(true);
	const box = await button.boundingBox();
	expect(box, `#${buttonId} has no bounding box`).not.toBeNull();
	if (!box) return;
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await page.mouse.move(x, y);
	const hitsButton = await page.evaluate(
		([cx, cy, id]) => {
			const hovered = document.elementFromPoint(cx, cy);
			const target = document.getElementById(id);
			return !!hovered && !!target && (hovered === target || target.contains(hovered));
		},
		[x, y, buttonId] as const
	);
	expect(hitsButton, `the pointer at the ${buttonId} center does not hit the button`).toBe(true);
	await page.mouse.wheel(0, direction === "up" ? -NOTCH : NOTCH);
}

/**
 * One real wheel over the player's center, away from every feature button: no speed button is
 * under the pointer, so nothing may claim the gesture. Defaults to wheel-down because a page
 * parked at the top can never move on a wheel-up - the direction that must always scroll.
 */
async function wheelOverPlayer(page: Page, direction: "down" | "up" = "down") {
	await ensurePlayerControlsVisible(page, watch);
	const playerBox = await page.locator("#movie_player").boundingBox();
	expect(playerBox, "#movie_player has no bounding box").not.toBeNull();
	if (!playerBox) return;
	await page.mouse.move(playerBox.x + playerBox.width / 2, playerBox.y + playerBox.height / 2);
	await page.mouse.wheel(0, direction === "up" ? -NOTCH : NOTCH);
}

test.describe("scrollWheelSpeedButtonControl", () => {
	test("is disabled in the shipped defaults", async () => {
		await verifyShippedDefaults("scrollWheelSpeedButtonControl");
	});

	for (const pageType of testPages) {
		test(`loads ${pageType} cleanly at its defaults`, async ({ page }) => {
			await verifyLoadsAtDefaults(page, pageType);
		});
	}

	test(`wheel up over the speed button increases the playback rate by the step on ${watch}`, async ({
		page
	}) => {
		await setupWatch(page);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		await wheelOverButton(page, increaseButtonId, "up");
		await expectSpeed(page, speed + step);
	});

	test(`wheel down over the speed button decreases the playback rate by the step on ${watch}`, async ({
		page
	}) => {
		await setupWatch(page);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		await wheelOverButton(page, decreaseButtonId, "down");
		await expectSpeed(page, speed - step);
	});

	test(`wheel over the reset button adjusts the playback rate by the step in both directions on ${watch}`, async ({
		page
	}) => {
		await setupWatch(page);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		// #661's toggle ships on, so the reset button is part of the family out of the box and the
		// wheel must treat it exactly like its +/- siblings: step up, step down, page never scrolls.
		await expectFeatureButtonToBeTruthy(page, resetButtonId);
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		const scrollBefore = await page.evaluate(() => window.scrollY);
		await wheelOverButton(page, resetButtonId, "up");
		await expectSpeed(page, speed + step);
		expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
		await wheelOverButton(page, resetButtonId, "down");
		await expectSpeed(page, speed);
		expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
	});

	test(`wheel over the speed button does not scroll the page on ${watch}`, async ({ page }) => {
		await setupWatch(page);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		const scrollBefore = await page.evaluate(() => window.scrollY);
		await wheelOverButton(page, increaseButtonId, "down");
		await expectSpeed(page, speed - step);
		// The gesture was consumed by the button: the page must not have moved under it.
		expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
		// Control: away from the button the wheel still scrolls the page, so the assertion above
		// measures the button's isolation and not an unscrollable page.
		const playerBox = await page.locator("#movie_player").boundingBox();
		expect(playerBox, "#movie_player has no bounding box").not.toBeNull();
		if (!playerBox) return;
		await page.mouse.move(playerBox.x + playerBox.width / 2, playerBox.y + playerBox.height / 2);
		const scrollAway = await page.evaluate(() => window.scrollY);
		await page.mouse.wheel(0, NOTCH * 2);
		await expect
			.poll(async () => page.evaluate(() => window.scrollY), { timeout: 5000 })
			.toBeGreaterThan(scrollAway);
		await expectToStay(async () => getCurrentSpeed(page, watch), speed - step, { page });
	});

	test(`wheel adjusts the rate while an overlay covers the speed button on ${watch}`, async ({
		page
	}) => {
		await setupWatch(page);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		await ensurePlayerControlsVisible(page, watch);
		const button = page.locator(`#${increaseButtonId}`);
		await expect(button).toBeAttached();
		const box = await button.boundingBox();
		expect(box, `#${increaseButtonId} has no bounding box`).not.toBeNull();
		if (!box) return;
		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;
		await page.mouse.move(x, y);
		// A hit-testable span stacked exactly over the button - the shape YouTube's own overlays
		// take over the controls (its volume-area span, suggested-action touch shapes). The wheel's
		// target becomes the span, so only the pointer-position fallback can still claim it.
		await page.evaluate(
			([cx, cy, w, h]) => {
				const overlay = document.createElement("span");
				overlay.id = "yte-test-control-overlay";
				overlay.style.cssText = `position:fixed;left:${cx - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;z-index:999999;`;
				document.body.append(overlay);
			},
			[x, y, box.width, box.height] as const
		);
		await expect
			.poll(async () =>
				page.evaluate(([cx, cy, id]) => document.elementFromPoint(cx, cy)?.id === id, [
					x,
					y,
					"yte-test-control-overlay"
				] as const)
			)
			.toBe(true);
		// The fallback only claims for a visible button; the hover above is what keeps the
		// controls from fading out under the assertion.
		await expect
			.poll(async () =>
				page.evaluate((id) => {
					const el = document.getElementById(id);
					return el ? getComputedStyle(el).visibility : "missing";
				}, increaseButtonId)
			)
			.toBe("visible");
		await page.mouse.wheel(0, -NOTCH);
		await expectSpeed(page, speed + step);
	});

	test(`uses the configured step size without a reload on ${watch}`, async ({ page }) => {
		await setupWatch(page);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		// A non-default step written after the enable: the handler reads the live config per apply.
		await setOption(page, "scrollWheelSpeedButtonControl.step", 0.5);
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		await wheelOverButton(page, increaseButtonId, "up");
		await expectSpeed(page, speed + 0.5);
		await setOption(page, "scrollWheelSpeedButtonControl.step", step);
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		await wheelOverButton(page, increaseButtonId, "up");
		await expectSpeed(page, speed + step);
	});

	test(`stops adjusting the speed once disabled and resumes on re-enable on ${watch}`, async ({
		page
	}) => {
		await setupWatch(page);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		await wheelOverButton(page, increaseButtonId, "up");
		await expectSpeed(page, speed + step);
		await disableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await wheelOverButton(page, increaseButtonId, "up");
		await expectToStay(async () => getCurrentSpeed(page, watch), speed + step, { page });
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await wheelOverButton(page, increaseButtonId, "up");
		await expectSpeed(page, speed + step * 2);
	});

	test(`stays quiet when the speed buttons are absent on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		// playbackSpeedButtons stays off, so there is nothing to hover: the wheel over the player
		// must fall through untouched (the harness fails the test on any extension error).
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		await wheelOverPlayer(page, "up");
		await expectToStay(async () => getCurrentSpeed(page, watch), speed, { page });
		// The reset half of the family can be switched off on its own (#661's toggle): its element
		// must be gone, and the wheel must stay quiet outside the remaining +/- buttons - a phantom
		// claim for the absent reset button would change the rate under the pointer here.
		await enableFeature(page, "playbackSpeedButtons.button.enabled");
		await expectFeatureButtonToBeTruthy(page, resetButtonId);
		await setOption(page, "playbackSpeedButtons.resetButton.enabled", false);
		await expectFeatureButtonToBeFalsy(page, resetButtonId);
		const scrollBefore = await page.evaluate(() => window.scrollY);
		await wheelOverPlayer(page);
		await expectToStay(async () => getCurrentSpeed(page, watch), speed, { page });
		// Nothing to hover: the wheel belongs to the page while the reset button is off.
		await expect
			.poll(async () => page.evaluate(() => window.scrollY), { timeout: 5000 })
			.toBeGreaterThan(scrollBefore);
	});

	test(`shows the on-screen display when the speed changes on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		// The wheel path forces displayType "text": a config of "no_display" is what makes the
		// painted-pixel assertion falsifiable - a display honouring the setting draws nothing.
		await setOption(page, "onScreenDisplay.type", "no_display");
		await setOption(page, "onScreenDisplay.position", "top_left");
		await setOption(page, "onScreenDisplay.hideTime", 10000);
		await enableSpeedButtons(page);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", speed);
		await expectSpeed(page, speed);
		await expect(page.locator(OSD_SELECTOR)).not.toBeAttached();
		await wheelOverButton(page, increaseButtonId, "up");
		await expectSpeed(page, speed + step);
		await expect(page.locator(OSD_SELECTOR)).toBeVisible({ timeout: 10000 });
		// An empty canvas would satisfy visibility; the new speed has to have been drawn on it.
		await expect.poll(async () => hasPaintedPixels(page), { timeout: 5000 }).toBe(true);
	});

	test(`clicking the reset button restores 1x when playerSpeed is off on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", 1.5);
		await expectSpeed(page, 1.5);
		await addResetButton(page);
		await clickResetButton(page);
		await expectSpeed(page, 1);
	});

	test(`clicking the reset button restores the playerSpeed target when it is enabled on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playerSpeed.speed", 1.5);
		await setOption(page, "playbackSpeedButtons.speed", step);
		await setOption(page, "playbackSpeedButtons.button.placement", left);
		await enableFeature(page, "playerSpeed.enabled");
		await enableFeature(page, "playbackSpeedButtons.button.enabled");
		await expectFeatureButtonToBeTruthy(page, increaseButtonId);
		await enableFeature(page, "scrollWheelSpeedButtonControl.enabled");
		// Enforcement takes a moment (its own player retries), hence the longer budget.
		await expectSpeed(page, 1.5, 10_000);
		// The +/- button's own click keeps working - this feature must not have intercepted it - and
		// moves the rate off the enforced target; its setPlayerSpeed marks a manual override, so
		// playerSpeed stands down from here and cannot restore 1.5 on its own.
		await clickFeatureButton(page, watch, increaseButtonId, left);
		await expectSpeed(page, 1.75);
		await expectToStay(async () => getCurrentSpeed(page, watch), 1.75, { page });
		await addResetButton(page);
		await clickResetButton(page);
		await expectSpeed(page, 1.5);
	});

	test(`persists after a full page reload on ${watch}`, async ({ page }) => {
		const assertOn = async (assertPage: Page) => {
			await expectFeatureButtonToBeTruthy(assertPage, increaseButtonId);
			await setValueOnYouTubePlayer(assertPage, watch, "setPlaybackRate", speed);
			await expectSpeed(assertPage, speed);
			await wheelOverButton(assertPage, increaseButtonId, "up");
			await expectSpeed(assertPage, speed + step);
		};
		await verifyReloadPersistence(page, watch, "scrollWheelSpeedButtonControl", {
			assertOn,
			setup: async (setupPage) => {
				await setOption(setupPage, "playbackSpeedButtons.speed", step);
				await setOption(setupPage, "playbackSpeedButtons.button.placement", left);
				await enableFeature(setupPage, "playbackSpeedButtons.button.enabled");
			}
		});
	});

	test(`raises no errors on a non-target page`, async ({ page }) => {
		test.skip(nonTargetPage === undefined, "every page type belongs to this feature");
		if (!nonTargetPage) return;
		await verifyNonTargetSilence(page, nonTargetPage, "scrollWheelSpeedButtonControl");
	});
});
