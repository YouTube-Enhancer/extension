import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/playbackSpeedButtons/index.metadata";
import {
	expectFeatureButtonToBeFalsy,
	expectFeatureButtonToBeIn,
	expectFeatureButtonToBeTruthy
} from "@/src/utils/_tests/assertions";
import { pageTypeRecord, placementRecord } from "@/src/utils/_tests/constants";
import { clickFeatureButton, enableFeature, setOption } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { OSD_SELECTOR as osdSelector, readOnScreenDisplayState } from "@/src/utils/_tests/osd";
import { getCurrentSpeed, setValueOnYouTubePlayer } from "@/src/utils/_tests/player";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import { expect, test, verifyNonTargetSilence, verifyReloadPersistence } from "@/tests/harness";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const { watch } = pageTypeRecord;
const { left, right } = placementRecord;

const decreaseButtonId = "yte-feature-decreasePlaybackSpeedButton-button";
const resetButtonId = "yte-feature-resetPlaybackSpeedButton-button";
const increaseButtonId = "yte-feature-increasePlaybackSpeedButton-button";
/** The three speed-button ids in the order their feature metadata declares them. */
const declaredOrder = [decreaseButtonId, resetButtonId, increaseButtonId] as const;

/** Fails unless all three buttons share a container and sit in their declared order. */
async function expectDeclaredSpeedButtonOrder(page: Page): Promise<void> {
	await expect
		.poll(async () => (await readSpeedButtonSlots(page)) !== null, { timeout: 15000 })
		.toBe(true);
	const slots = await readSpeedButtonSlots(page);
	expect(slots, "the three speed buttons must share one container").toHaveLength(3);
	expect(slots![0], "decrease must come before reset").toBeLessThan(slots![1]);
	expect(slots![1], "reset must come before increase").toBeLessThan(slots![2]);
}

/**
 * Fails unless the reset button's rendered geometry matches what issue #661's mockup asks for:
 * a full speedometer (needle up) inside a box the same size as its +/- siblings, overflowing
 * neither. The three-way read (box parity, path-in-box, needle direction) is what pins the icon:
 * when the rotation was applied to the <svg> root it resolved against the button's padded border
 * box and swung the gauge out of the clipped viewport, so the box grew to a rotated 52x51 while
 * only the needle stayed visible (probed live). Geometry only, no transform internals: a future
 * fix that pre-rotates the path data passes these too.
 */
async function expectResetIconGeometry(page: Page): Promise<void> {
	await expect
		.poll(
			async () => {
				const geometry = await page.evaluate(
					(ids) => {
						const [decreaseId, resetId, increaseId] = ids;
						const read = (id: string) => {
							const button = document.getElementById(id);
							const svg = button?.querySelector("svg");
							const path = svg?.querySelector("path");
							if (!button || !svg || !path) return null;
							const b = button.getBoundingClientRect();
							const s = svg.getBoundingClientRect();
							const p = path.getBoundingClientRect();
							const ctm = path.getScreenCTM();
							const map = (x: number, y: number) =>
								ctm ? { x: ctm.a * x + ctm.c * y + ctm.e, y: ctm.b * x + ctm.d * y + ctm.f } : null;
							return {
								button: {
									bottom: b.bottom,
									h: b.height,
									left: b.left,
									right: b.right,
									top: b.top,
									w: b.width
								},
								needle: { pivot: map(12, 12), tip: map(19.36, 7.74) },
								path: { bottom: p.bottom, left: p.left, right: p.right, top: p.top },
								svg: { h: s.height, w: s.width }
							};
						};
						return {
							decrease: read(decreaseId),
							increase: read(increaseId),
							reset: read(resetId)
						};
					},
					[decreaseButtonId, resetButtonId, increaseButtonId]
				);
				if (!geometry.reset || !geometry.increase || !geometry.decrease) return null;
				const { increase, reset } = geometry;
				// same box as the siblings (the root-transform bug rendered a rotated 52x51 box)
				const boxMatches =
					Math.abs(reset.svg.w - increase.svg.w) <= 1 &&
					Math.abs(reset.svg.h - increase.svg.h) <= 1;
				// the whole gauge stays inside its button (the root-transform bug overflowed below it)
				const inBox =
					reset.path.top >= reset.button.top - 1 &&
					reset.path.bottom <= reset.button.bottom + 1 &&
					reset.path.left >= reset.button.left - 1 &&
					reset.path.right <= reset.button.right + 1;
				// needle points straight up: tip vertically above the pivot, no sideways offset
				const {
					needle: { pivot, tip }
				} = reset;
				const needleUp =
					!!pivot && !!tip && tip.y < pivot.y - 5 && Math.abs(tip.x - pivot.x) <= 1.5;
				return boxMatches && inBox && needleUp
					? "ok"
					: JSON.stringify({ boxMatches, inBox, increase, needleUp, reset });
			},
			{ timeout: 15000 }
		)
		.toBe("ok");
}

/**
 * The declared-order slots of the three speed buttons inside their shared container, or null while
 * any of them is missing. The reset button's whole point is landing between its siblings, so every
 * placement test reads the DOM order back rather than trusting the placement pass.
 */
async function readSpeedButtonSlots(page: Page): Promise<null | number[]> {
	return page.evaluate((ids) => {
		const elements = ids.map((id) => document.getElementById(id));
		if (elements.some((element) => !element)) return null;
		const [first] = elements;
		const { parentElement: parent } = first!;
		if (!parent) return null;
		return elements.map((element) => Array.from(parent.children).indexOf(element!));
	}, declaredOrder);
}

test.describe("resetPlaybackSpeedButton", () => {
	const enable = (page: Page) => enableFeature(page, "playbackSpeedButtons.button.enabled");
	/** The reset toggle's own switch, independent of the +/- buttons it sits between. */
	const setResetToggle = (page: Page, enabled: boolean) =>
		setOption(page, "playbackSpeedButtons.resetButton.enabled", enabled);

	test(`renders between the speed buttons in ${left} with its declared order`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playbackSpeedButtons.button.placement", left);
		await enable(page);
		await expectFeatureButtonToBeIn(page, resetButtonId, left);
		await expectFeatureButtonToBeIn(page, decreaseButtonId, left);
		await expectFeatureButtonToBeIn(page, increaseButtonId, left);
		await expectDeclaredSpeedButtonOrder(page);
		// The button is icon-only; its label names the speed it will restore.
		await expect
			.poll(async () => page.locator(`#${resetButtonId}`).getAttribute("data-title"))
			.toBe("Reset Speed to 1");
	});

	test(`renders an upward speedometer in a box matching its siblings on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playbackSpeedButtons.button.placement", left);
		await enable(page);
		await expectFeatureButtonToBeIn(page, resetButtonId, left);
		await expectDeclaredSpeedButtonOrder(page);
		await expectResetIconGeometry(page);
	});

	test(`follows the configured placement (${right}) and keeps its declared order`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playbackSpeedButtons.button.placement", right);
		await enable(page);
		await expectFeatureButtonToBeIn(page, resetButtonId, right);
		await expectDeclaredSpeedButtonOrder(page);
	});

	test(`click resets playback speed to 1 when playerSpeed is off on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playbackSpeedButtons.button.placement", left);
		// A non-target rate the reset has to move away from; playerSpeed stays off, so the target is 1x.
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", 1.5);
		await enable(page);
		await expect
			.poll(async () => getCurrentSpeed(page, watch), { intervals: [200], timeout: 5000 })
			.toBe(1.5);
		await clickFeatureButton(page, watch, resetButtonId, left);
		await expect
			.poll(async () => getCurrentSpeed(page, watch), { intervals: [200], timeout: 5000 })
			.toBe(1);
	});

	test(`click resets playback speed to the configured playerSpeed on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playerSpeed.speed", 1.5);
		await setOption(page, "playbackSpeedButtons.button.placement", left);
		await enableFeature(page, "playerSpeed.enabled");
		await enable(page);
		await expect
			.poll(async () => getCurrentSpeed(page, watch), { intervals: [200], timeout: 10000 })
			.toBe(1.5);
		// Drop off the enforced rate so the click has a change to make. A reset that wrongly targeted
		// 1x would pin the rate there (setPlayerSpeed marks a manual override, so playerSpeed's
		// enforcement stands down) and fail this assertion.
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", 1);
		await clickFeatureButton(page, watch, resetButtonId, left);
		await expect
			.poll(async () => getCurrentSpeed(page, watch), { intervals: [200], timeout: 5000 })
			.toBe(1.5);
	});

	test(`can be toggled without touching the speed buttons it sits between on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playbackSpeedButtons.button.placement", left);
		await enable(page);
		await expectFeatureButtonToBeTruthy(page, resetButtonId);
		await setResetToggle(page, false);
		await expectFeatureButtonToBeFalsy(page, resetButtonId);
		// The +/- buttons are unaffected: the toggle is the reset button's own.
		await expectFeatureButtonToBeTruthy(page, increaseButtonId);
		await expectFeatureButtonToBeTruthy(page, decreaseButtonId);
		await setResetToggle(page, true);
		await expectFeatureButtonToBeTruthy(page, resetButtonId);
		await expectDeclaredSpeedButtonOrder(page);
	});

	test(`on-screen display appears when the reset button is clicked on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playbackSpeedButtons.button.placement", left);
		// The click path forces displayType "text" and ignores onScreenDisplay.type, so "no_display" is
		// what makes the painted-pixel assertion falsifiable: a display honouring the setting draws nothing.
		await setOption(page, "onScreenDisplay.type", "no_display");
		await setOption(page, "onScreenDisplay.position", "top_left");
		await setOption(page, "onScreenDisplay.padding", 0);
		await setOption(page, "onScreenDisplay.hideTime", 5000);
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", 1.5);
		await enable(page);
		await expect(page.locator(osdSelector)).not.toBeAttached();
		await clickFeatureButton(page, watch, resetButtonId, left);
		await expect
			.poll(
				async () => {
					const state = await readOnScreenDisplayState(page);
					return state && state.painted > 0 ? { left: state.left, top: state.top } : null;
				},
				{ timeout: 5000 }
			)
			.toEqual({ left: "0px", top: "0px" });
	});

	test(`reset button should persist after full page reload`, async ({ page }) => {
		await verifyReloadPersistence(page, testPages[0], "playbackSpeedButtons", {
			assertOff: async (target) => {
				await expectFeatureButtonToBeFalsy(target, resetButtonId);
			},
			assertOn: async (target) => {
				await expectFeatureButtonToBeTruthy(target, resetButtonId);
				await expectDeclaredSpeedButtonOrder(target);
			},
			enable,
			setup: async (target) => {
				await setOption(target, "playbackSpeedButtons.button.placement", left);
			}
		});
	});

	test(`reset button should not appear on non-target page`, async ({ page }) => {
		await verifyNonTargetSilence(page, nonTargetPage!, "playbackSpeedButtons", {
			assertOff: async (target) => {
				await expectFeatureButtonToBeFalsy(target, resetButtonId);
				await expectFeatureButtonToBeFalsy(target, increaseButtonId);
			},
			enable
		});
	});
});
