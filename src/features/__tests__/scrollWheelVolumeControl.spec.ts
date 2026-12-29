import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/scrollWheelVolumeControl/index.metadata";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectToStay
} from "@/src/utils/_tests/assertions";
import { pageTypeRecord, placementRecord, volume } from "@/src/utils/_tests/constants";
import {
	disableFeature,
	enableFeature,
	expectFeatureSilentOnNonTargetPage,
	setOption
} from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import { navigateToPageType, spaNavigateToRelatedVideo } from "@/src/utils/_tests/navigation";
import { hoverTooltipText, setCheckbox } from "@/src/utils/_tests/options";
import { pageSetup } from "@/src/utils/_tests/pageSetup";
import {
	adjustWithScrollWheel,
	dispatchWheelNotches,
	getCurrentSpeed,
	getCurrentVolume,
	isPlayerMuted,
	mutePlayer,
	setValueOnYouTubePlayer,
	setVolume,
	waitForScrollWheelControl,
	waitForScrollWheelVolumeControl,
	waitForYoutubePlayerReady,
	WHEEL_DELTA_PER_NOTCH
} from "@/src/utils/_tests/player";
import { resolvePageTypes } from "@/src/utils/_tests/utils";
import { expect, optionsTest, test } from "@/tests/harness";
const { home, shorts, watch } = pageTypeRecord;
const { right } = placementRecord;
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const modifierKeys = ["altKey", "ctrlKey", "shiftKey"] as const;
const steps = 5;
// Added by onWheel while a right-click scroll is in progress; the CSS keyed on it hides YouTube's own menu.
const CONTEXT_MENU_CLASS = "yte-context-menu-visible";
const SETTINGS_MENU_SELECTOR = ".ytp-settings-menu:not(#yte-feature-menu)";
const VOLUME_BOOST_BUTTON_ID = "yte-feature-volumeBoostButton-button";
// The rendered labels the options-page test drives; they come from the same locale entries the metadata points at.
const enableLabel = localeText("settings.sections.scrollWheelVolumeControl.enable.label");
const holdModifierKeyLabel = localeText(
	"settings.sections.scrollWheelVolumeControl.settings.holdModifierKey.label"
);
const modifierKeySelectLabel = localeText(
	"settings.sections.scrollWheelVolumeControl.settings.holdModifierKey.select.label"
);

/** Dispatches a bubbling mouse event on the player container and reports whether a handler cancelled it. */
async function dispatchMouseEventOnPlayer(page: Page, type: string): Promise<boolean> {
	return page.evaluate((type) => {
		const player = document.querySelector("div#movie_player");
		if (!player) throw new Error("Player container not found");
		return !player.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
	}, type);
}
/**
 * Dispatches one wheel notch on an element inside the player, so the control's listener receives the event
 * with that element as its target rather than the player container.
 */
async function dispatchWheelOverElement(
	page: Page,
	selector: string,
	direction: "down" | "up"
): Promise<void> {
	await page.evaluate(
		([selector, deltaY]) => {
			const target = document.querySelector(selector);
			if (!target) throw new Error(`Wheel target ${selector} not found`);
			target.dispatchEvent(
				new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaMode: 0, deltaY })
			);
		},
		[selector, direction === "up" ? -WHEEL_DELTA_PER_NOTCH : WHEEL_DELTA_PER_NOTCH] as const
	);
}
async function enableVolumeControl(page: Page, stepSize = steps) {
	await navigateToPageType(page, watch);
	await setOption(page, "scrollWheelVolumeControl.steps", stepSize);
	await enableFeature(page, "scrollWheelVolumeControl.enabled");
	await waitForScrollWheelVolumeControl(page, true);
	await setVolume(page, volume, watch);
	await expect.poll(async () => getCurrentVolume(page, watch)).toBe(volume);
}
test.describe("scrollWheelVolumeControl", () => {
	for (const pageType of testPages) {
		test(`should increase volume on ${pageType}`, async ({ page }) => {
			await adjustWithScrollWheel({
				controlType: "Volume",
				direction: "up",
				initialValue: volume,
				page,
				pageType,
				steps: 5
			});
		});
	}
	// Fresh page with the shipped defaults, before any enable: the control's body signal must be
	// absent and a bare wheel must leave the volume alone. Watch only - the attach path has no
	// page-specific branch beyond the container lookup.
	test(`volume should not change by default on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await waitForScrollWheelVolumeControl(page, false);
		await setVolume(page, volume, watch);
		await expect.poll(async () => getCurrentVolume(page, watch)).toBe(volume);
		await dispatchWheelNotches(page, watch, "up", 1);
		await expectToStay(async () => getCurrentVolume(page, watch), volume, { page });
	});
	// The only page-specific branch is findPlayerContainer's container lookup, which the increase test above already
	// exercises on every page type; direction and navigation add no page-specific path, so these run on watch only
	// (the live fixture re-crawls the channel and costs up to 120 s per iteration).
	test(`should decrease volume on ${watch}`, async ({ page }) => {
		await adjustWithScrollWheel({
			controlType: "Volume",
			direction: "down",
			initialValue: volume,
			page,
			pageType: watch,
			steps: 5
		});
	});
	test(`should persist volume control after navigation on ${watch}`, async ({ page }) => {
		await adjustWithScrollWheel({
			controlType: "Volume",
			direction: "up",
			initialValue: volume,
			page,
			pageType: watch,
			steps: 5
		});
		await navigateToPageType(page, home);
		await navigateToPageType(page, watch);
		// Asserted in place: adjustWithScrollWheel would navigate again and re-enable the feature, which would
		// hide a listener that never re-attached after the navigation.
		await waitForScrollWheelVolumeControl(page, true);
		await setVolume(page, volume, watch);
		await expect.poll(async () => getCurrentVolume(page, watch)).toBe(volume);
		await dispatchWheelNotches(page, watch, "up");
		await expect
			.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
			.toBe(volume + 5);
	});
	// The modifier gate is a single boolean lookup on the wheel event and the direction is decided independently by
	// the stepper sign, so only the increase direction is exercised per modifier plus one decrease control below.
	for (const modifierKey of modifierKeys) {
		test(`should increase volume when holding '${
			modifierKey === "altKey" ? "Alt" : modifierKey === "ctrlKey" ? "Ctrl" : "Shift"
		}' modifier key`, async ({ page }) => {
			await adjustWithScrollWheel({
				controlType: "Volume",
				direction: "up",
				initialValue: volume,
				modifierKey,
				page,
				steps: 5,
				withModifierKey: true
			});
		});
	}
	test("should decrease volume when holding 'Ctrl' modifier key", async ({ page }) => {
		await adjustWithScrollWheel({
			controlType: "Volume",
			direction: "down",
			initialValue: volume,
			modifierKey: "ctrlKey",
			page,
			steps: 5,
			withModifierKey: true
		});
	});
	// onWheel evaluates the modifier gate and the right-click gate as independent conjuncts, so a single combination
	// is enough to prove they compose.
	test("should increase volume when holding 'Alt' modifier key and holding 'Right' click", async ({
		page
	}) => {
		await adjustWithScrollWheel({
			controlType: "Volume",
			direction: "up",
			initialValue: volume,
			modifierKey: "altKey",
			page,
			steps: 5,
			withModifierKey: true,
			withRightClick: true
		});
	});
	test("should increase volume when holding 'Right' click", async ({ page }) => {
		await adjustWithScrollWheel({
			controlType: "Volume",
			direction: "up",
			initialValue: volume,
			page,
			steps: 5,
			withRightClick: true
		});
	});
	// The gate cases below run on watch only: onWheel has no page-specific branch and the live fixture costs
	// up to 120 s per iteration.
	test(`ignores a wheel notch with the wrong modifier when 'holdModifierKey' is on on ${watch}`, async ({
		page
	}) => {
		await enableVolumeControl(page);
		await enableFeature(page, "scrollWheelVolumeControl.holdModifierKey");
		await setOption(page, "scrollWheelVolumeControl.modifierKey", "ctrlKey");
		// A modifier other than the configured one has to be rejected...
		await dispatchWheelNotches(page, watch, "up", 1, { altKey: true });
		await expectToStay(async () => getCurrentVolume(page, watch), volume, { page });
		// ...and so does a bare wheel, which is what the option is for.
		await dispatchWheelNotches(page, watch, "up", 1);
		await expectToStay(async () => getCurrentVolume(page, watch), volume, { page });
		// Control: the configured modifier is still accepted, so the windows above measure the gate rather
		// than a wheel event that never reached the listener.
		await dispatchWheelNotches(page, watch, "up", 1, { ctrlKey: true });
		await expect
			.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
			.toBe(volume + steps);
	});
	test(`does not change the volume when 'holdRightClick' is on and no button is held on ${watch}`, async ({
		page
	}) => {
		await enableVolumeControl(page);
		await enableFeature(page, "scrollWheelVolumeControl.holdRightClick");
		await dispatchWheelNotches(page, watch, "up", 1);
		await expectToStay(async () => getCurrentVolume(page, watch), volume, { page });
		// Control: the same notch with the right button held is accepted.
		await dispatchWheelNotches(page, watch, "up", 1, { buttons: 2 });
		await expect
			.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
			.toBe(volume + steps);
	});
	test(`suppresses the context menu while right-click scrolling and restores it on ${watch}`, async ({
		page
	}) => {
		await enableVolumeControl(page);
		await enableFeature(page, "scrollWheelVolumeControl.holdRightClick");
		await expectBodyWithoutClass(page, CONTEXT_MENU_CLASS);
		await dispatchWheelNotches(page, watch, "up", 1, { buttons: 2 });
		// The class is what keeps YouTube's context menu off the screen for the duration of the gesture.
		await expectBodyWithClass(page, CONTEXT_MENU_CLASS);
		await expect
			.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
			.toBe(volume + steps);
		// Releasing the right button ends the gesture and gives the menu back.
		await dispatchMouseEventOnPlayer(page, "mouseup");
		await expectBodyWithoutClass(page, CONTEXT_MENU_CLASS);
		// Re-arm, and this time let the context menu event end it: the native menu is cancelled outright.
		await dispatchWheelNotches(page, watch, "up", 1, { buttons: 2 });
		await expectBodyWithClass(page, CONTEXT_MENU_CLASS);
		expect(await dispatchMouseEventOnPlayer(page, "contextmenu")).toBe(true);
		await expectBodyWithoutClass(page, CONTEXT_MENU_CLASS);
	});
	test(`yields to the speed control when its modifier is held on ${watch}`, async ({ page }) => {
		await enableVolumeControl(page);
		await setOption(page, "scrollWheelSpeedControl.steps", 0.25);
		await setOption(page, "scrollWheelSpeedControl.modifierKey", "altKey");
		await enableFeature(page, "scrollWheelSpeedControl.enabled");
		await waitForScrollWheelControl(page, "speed", true);
		await setValueOnYouTubePlayer(page, watch, "setPlaybackRate", 1);
		await expect.poll(async () => getCurrentSpeed(page, watch)).toBe(1);
		await dispatchWheelNotches(page, watch, "up", 1, { altKey: true });
		// The volume control has no modifier requirement here, so only the precedence rule stops it.
		await expectToStay(async () => getCurrentVolume(page, watch), volume, { page });
		expect(await getCurrentSpeed(page, watch)).toBe(1.25);
		// Without the speed modifier the same notch belongs to the volume control again.
		await dispatchWheelNotches(page, watch, "up", 1);
		await expect
			.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
			.toBe(volume + steps);
	});
	test(`unmutes the player when the volume is scrolled while muted on ${watch}`, async ({
		page
	}) => {
		await enableVolumeControl(page);
		await mutePlayer(page);
		await expect.poll(async () => isPlayerMuted(page), { timeout: 5000 }).toBe(true);
		await dispatchWheelNotches(page, watch, "up");
		await expect.poll(async () => isPlayerMuted(page), { timeout: 5000 }).toBe(false);
		await expect
			.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
			.toBe(volume + steps);
	});
	test(`ignores wheel events over the volume boost button on ${watch}`, async ({ page }) => {
		await enableVolumeControl(page);
		await enableFeature(page, "volumeBoost.enabled");
		await setOption(page, "volumeBoost.mode", "per_video");
		await setOption(page, "volumeBoost.button.placement", right);
		await expect(page.locator(`.ytp-right-controls #${VOLUME_BOOST_BUTTON_ID}`)).toBeAttached({
			timeout: 10000
		});
		// The button lives inside the player, so the notch does reach the control's listener; the button has
		// its own wheel handler and the player volume must be left alone.
		await dispatchWheelOverElement(page, `#${VOLUME_BOOST_BUTTON_ID}`, "up");
		await expectToStay(async () => getCurrentVolume(page, watch), volume, { page });
		// Control: the same notch over the player itself does move the volume.
		await dispatchWheelNotches(page, watch, "up");
		await expect
			.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
			.toBe(volume + steps);
	});
	test(`ignores wheel events over the YouTube settings panel on ${watch}`, async ({ page }) => {
		await enableVolumeControl(page);
		await page.locator("div#movie_player").hover();
		await page
			.locator(".ytp-settings-button")
			.evaluate((button: HTMLButtonElement) => button.click());
		const settingsMenu = page.locator(SETTINGS_MENU_SELECTOR);
		await expect(settingsMenu).toBeVisible({ timeout: 10000 });
		// Scrolling inside the open panel has to scroll the panel, not the volume.
		await dispatchWheelOverElement(page, SETTINGS_MENU_SELECTOR, "up");
		await expectToStay(async () => getCurrentVolume(page, watch), volume, { page });
		// Control: the same notch over the player itself does move the volume.
		await dispatchWheelNotches(page, watch, "up");
		await expect
			.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
			.toBe(volume + steps);
	});
	test(`keeps adjusting the volume after an in-page navigation to another video on ${watch}`, async ({
		page
	}) => {
		test.setTimeout(120_000);
		await enableVolumeControl(page);
		// A genuine in-document navigation, which is the only path that runs onNavigate; YouTube reuses the
		// player element across it, so what this observes is that onNavigate leaves the control attached and
		// still driving the player.
		await spaNavigateToRelatedVideo(page);
		await waitForScrollWheelVolumeControl(page, true);
		await setVolume(page, volume, watch);
		await expect.poll(async () => getCurrentVolume(page, watch)).toBe(volume);
		await dispatchWheelNotches(page, watch, "up");
		await expect
			.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
			.toBe(volume + steps);
	});
	test(`keeps adjusting the volume after moving to the next short on ${shorts}`, async ({
		page
	}) => {
		test.setTimeout(120_000);
		await navigateToPageType(page, shorts);
		await setOption(page, "scrollWheelVolumeControl.steps", steps);
		await enableFeature(page, "scrollWheelVolumeControl.enabled");
		await waitForScrollWheelVolumeControl(page, true);
		// Moving to the next short is an in-page navigation after which YouTube swaps the shorts player element, so
		// a control pinned to the element it found on enable would be driving a discarded player.
		const before = page.url();
		const next = page
			.locator("#navigation-button-down button, button[aria-label='Next video']")
			.first();
		await expect(next).toBeVisible({ timeout: 15000 });
		await next.click();
		await page.waitForURL(
			(url) => url.toString() !== before && url.pathname.startsWith("/shorts/"),
			{ timeout: 30000 }
		);
		await waitForYoutubePlayerReady(page, shorts);
		await pageSetup(page);
		await waitForScrollWheelVolumeControl(page, true);
		await setVolume(page, volume, shorts);
		await expect.poll(async () => getCurrentVolume(page, shorts)).toBe(volume);
		await dispatchWheelNotches(page, shorts, "up");
		await expect
			.poll(async () => getCurrentVolume(page, shorts), { timeout: 5000 })
			.toBe(volume + steps);
	});
	test.describe("stepper", () => {
		test("applies every notch of a rapid wheel burst on watch", async ({ page }) => {
			await enableVolumeControl(page);
			// Five notches in one burst exceed the per-apply cap, so the stepper has to flush the remainder instead of dropping it.
			await dispatchWheelNotches(page, watch, "up", 5);
			await expect
				.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
				.toBe(volume + 5 * steps);
		});
		test("applies an updated step size without reloading on watch", async ({ page }) => {
			await enableVolumeControl(page);
			await dispatchWheelNotches(page, watch, "up");
			await expect
				.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
				.toBe(volume + steps);
			await setOption(page, "scrollWheelVolumeControl.steps", steps * 2);
			// Restart from a known volume so the second notch is measured against the new step size alone.
			await setVolume(page, steps * 4, watch);
			await expect.poll(async () => getCurrentVolume(page, watch)).toBe(steps * 4);
			await dispatchWheelNotches(page, watch, "up");
			await expect
				.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
				.toBe(steps * 6);
		});
		test("moves by the full step size from a volume the step does not divide on watch", async ({
			page
		}) => {
			// #1516: the first notch used to snap the volume onto a multiple of the step, so 25 with a step of 2
			// moved to 24 instead of 23, and back up to 28 instead of 27.
			const stepSize = 2;
			await enableVolumeControl(page, stepSize);
			await setVolume(page, 25, watch);
			await expect.poll(async () => getCurrentVolume(page, watch)).toBe(25);
			await dispatchWheelNotches(page, watch, "down");
			await expect.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 }).toBe(23);
			await dispatchWheelNotches(page, watch, "up");
			await expect.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 }).toBe(25);
			await dispatchWheelNotches(page, watch, "up");
			await expect.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 }).toBe(27);
		});
		test("clamps the volume at the player bounds on watch", async ({ page }) => {
			const stepSize = 7;
			await enableVolumeControl(page, stepSize);
			await dispatchWheelNotches(page, watch, "up");
			// 10 is not a multiple of 7, but the step is applied as it stands, so the first notch lands on 17.
			await expect.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 }).toBe(17);
			await setVolume(page, 98, watch);
			await expect.poll(async () => getCurrentVolume(page, watch)).toBe(98);
			// 98 + 7 gives 105, which has to be clamped to the maximum.
			await dispatchWheelNotches(page, watch, "up");
			await expect.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 }).toBe(100);
		});
		test("stops adjusting volume once disabled on watch", async ({ page }) => {
			await enableVolumeControl(page);
			await dispatchWheelNotches(page, watch, "up");
			await expect
				.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
				.toBe(volume + steps);
			await disableFeature(page, "scrollWheelVolumeControl.enabled");
			await waitForScrollWheelVolumeControl(page, false);
			await dispatchWheelNotches(page, watch, "up");
			await expectToStay(async () => getCurrentVolume(page, watch), volume + steps, { page });
			// Re-enabling has to re-attach on the same document, which is the disabled state's counterpart.
			await enableFeature(page, "scrollWheelVolumeControl.enabled");
			await waitForScrollWheelVolumeControl(page, true);
			await dispatchWheelNotches(page, watch, "up");
			await expect
				.poll(async () => getCurrentVolume(page, watch), { timeout: 5000 })
				.toBe(volume + 2 * steps);
		});
	});
});

test(`enabling on ${home}, a non-target page, raises no errors`, async ({ page }) => {
	await expectFeatureSilentOnNonTargetPage(page, "scrollWheelVolumeControl.enabled", home);
});

optionsTest.describe("scrollWheelVolumeControl options", () => {
	optionsTest("modifier key select names the gate that is actually off", async ({ page }) => {
		// The volume select is labelled "Volume modifier key" (renamed from "Modifier key" when the
		// two wheel controls' identical labels collided on the website), so filter to this feature
		// first; the speed control's select is "Speed modifier key".
		await page
			.getByPlaceholder(localeText("pages.options.extras.settingSearch.placeholder"))
			.fill("scrollWheelVolumeControl");
		const modifierKeySelect = page.getByLabel(modifierKeySelectLabel, { exact: true });
		const reason = async () => hoverTooltipText(page, modifierKeySelectLabel);
		const singular = (option: string) =>
			localeText("pages.options.extras.optionDisabled.singular").replace("{{OPTION}}", option);
		// At defaults the feature is off, so enabling it is the gate the tooltip has to name. The speed
		// control's holdModifierKey defaults to true, so the volume enable is not conflict-disabled here.
		await expect(modifierKeySelect).toBeDisabled({ timeout: 15000 });
		await expect.poll(reason, { timeout: 15000 }).toBe(singular(enableLabel));
		await setCheckbox(page, enableLabel, true);
		// holdModifierKey defaults to false, so enabling the feature alone leaves the select disabled, and
		// the tooltip has to name that gate instead of the already-on feature.
		await expect(modifierKeySelect).toBeDisabled();
		await expect.poll(reason, { timeout: 15000 }).toBe(singular(holdModifierKeyLabel));
	});
});
