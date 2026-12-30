import type { Page } from "@playwright/test";

import type { FeatureKeys } from "@/src/features/_registry/types";
import type { AllButtonNames } from "@/src/types";
import type { FeatureButtonEntry } from "@/src/utils/_tests/metadata";

import {
	MINI_PLAYER_ACTIVE_CLASS,
	MINI_PLAYER_CLOSE_ID,
	MINI_PLAYER_OVERLAY_ID,
	MINI_PLAYER_SENTINEL_ID
} from "@/src/features/miniPlayer/constants";
import {
	expectFeatureButtonToBeFalsy,
	expectFeatureButtonToBeIn,
	expectFeatureButtonToBeTruthy,
	expectFeatureMenuItemToBeFalsy,
	expectFeatureMenuItemToBeTruthy,
	expectToStay
} from "@/src/utils/_tests/assertions";
import { pageTypeRecord, placementRecord, placementSelectors } from "@/src/utils/_tests/constants";
import {
	clickFeatureButton,
	clickFeatureMenuItem,
	disableFeature,
	enableFeature,
	setOption
} from "@/src/utils/_tests/features";
import { isInTheaterMode } from "@/src/utils/_tests/fullscreen";
import { listFeatureButtons, loadAllFeatureMetadata } from "@/src/utils/_tests/metadata";
import {
	navigateToPageType,
	spaNavigateToRelatedVideo,
	waitForExtensionReady
} from "@/src/utils/_tests/navigation";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect, test } from "@/tests/harness";

const { below, left, menu, right } = placementRecord;
const { home, shorts, watch } = pageTypeRecord;
const featureButtons = listFeatureButtons(await loadAllFeatureMetadata());
/**
 * What a feature needs beyond its switch before its button renders. The metadata does not carry a button's
 * `shouldRender` condition, so the few that have one are named here, keyed on the feature so a rename is caught.
 */
const buttonPreconditions: Partial<Record<FeatureKeys, (page: Page) => Promise<void>>> = {
	// The reset button's own toggle ships on; pin it so a stale false in storage cannot hide it.
	playbackSpeedButtons: async (page) =>
		setOption(page, "playbackSpeedButtons.resetButton.enabled", true),
	// The volume boost button only exists in per-video mode.
	volumeBoost: async (page) => setOption(page, "volumeBoost.mode", "per_video")
};

test.describe("buttonController", () => {
	test.describe("featureMenu", () => {
		test("feature menu should be disabled", async ({ page }) => {
			await navigateToPageType(page, watch);
			await enableFeature(page, "screenshotButton.button.enabled");
			await setOption(page, "screenshotButton.button.placement", "feature_menu");
			const featureMenuButton = page.locator("#yte-feature-menu-button");
			await expect(featureMenuButton).toHaveCSS("display", "flex");
			await expect(featureMenuButton).toBeVisible();
			await disableFeature(page, "screenshotButton.button.enabled");
			await expect(featureMenuButton).toHaveCSS("display", "none");
			await expect(page.locator("#yte-feature-menu")).toHaveCSS("visibility", "hidden");
		});
		test("feature menu should open when button is clicked", async ({ page }) => {
			await navigateToPageType(page, watch);
			await enableFeature(page, "screenshotButton.button.enabled");
			await setOption(page, "screenshotButton.button.placement", "feature_menu");
			const featureMenuButton = page.locator("#yte-feature-menu-button");
			await expect(featureMenuButton).toBeAttached();
			await featureMenuButton.click();
			const featureMenu = page.locator("#yte-feature-menu");
			await expect(featureMenu).toBeVisible();
		});
		test("feature menu should reposition over its button when reopened after its left went stale", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await enableFeature(page, "screenshotButton.button.enabled");
			await setOption(page, "screenshotButton.button.placement", "feature_menu");
			const featureMenuButton = page.locator("#yte-feature-menu-button");
			const featureMenu = page.locator("#yte-feature-menu");
			await expect(featureMenuButton).toBeVisible();
			await featureMenuButton.click();
			await expect(featureMenu).toBeVisible();
			// Simulate the reported stale measurement: the menu anchored at the player left edge
			// instead of over its button. Closing and reopening must re-measure, not reuse it.
			await page.evaluate(() => {
				const menu = document.querySelector<HTMLDivElement>("#yte-feature-menu");
				if (menu) menu.style.left = "0px";
			});
			await page.mouse.move(0, 0);
			await page.waitForTimeout(200);
			await featureMenuButton.click();
			await expect(featureMenu).not.toBeVisible();
			await featureMenuButton.click();
			await expect(featureMenu).toBeVisible();
			// The anchor puts the button center inside the menu's horizontal span (right third);
			// a stale left at the player edge leaves the button far right of the menu.
			await expect
				.poll(
					async () => {
						const buttonBox = await featureMenuButton.boundingBox();
						const menuBox = await featureMenu.boundingBox();
						if (!buttonBox || !menuBox) return false;
						const buttonCenterX = buttonBox.x + buttonBox.width / 2;
						return buttonCenterX >= menuBox.x && buttonCenterX <= menuBox.x + menuBox.width;
					},
					{ timeout: 10_000 }
				)
				.toBe(true);
		});
		test("feature menu item should be added when feature enabled and removed when disabled", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await enableFeature(page, "screenshotButton.button.enabled");
			await setOption(page, "screenshotButton.button.placement", "feature_menu");
			await expectFeatureMenuItemToBeTruthy(page, "yte-feature-screenshotButton-menuitem");
			await disableFeature(page, "screenshotButton.button.enabled");
			await expectFeatureMenuItemToBeFalsy(page, "yte-feature-screenshotButton-menuitem");
		});
		test("feature menu should close when button is clicked again", async ({ page }) => {
			await navigateToPageType(page, watch);
			await enableFeature(page, "screenshotButton.button.enabled");
			await setOption(page, "screenshotButton.button.placement", "feature_menu");
			const featureMenuButton = page.locator("#yte-feature-menu-button");
			await expect(featureMenuButton).toBeAttached();
			// Open the menu
			await featureMenuButton.click();
			const featureMenu = page.locator("#yte-feature-menu");
			await expect(featureMenu).toBeVisible();
			// Move cursor away from the menu so it doesn't intercept the next click
			await page.mouse.move(0, 0);
			await page.waitForTimeout(200);
			// Close the menu
			await featureMenuButton.click();
			await expect(featureMenu).not.toBeVisible();
		});
		test("feature menu should open on hover and hide after the pointer leaves when openType is hover", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await enableFeature(page, "screenshotButton.button.enabled");
			await setOption(page, "screenshotButton.button.placement", menu);
			const featureMenuButton = page.locator("#yte-feature-menu-button");
			await expect(featureMenuButton).toBeVisible();
			await setOption(page, "featureMenu.openType", "hover");
			const featureMenu = page.locator("#yte-feature-menu");
			await featureMenuButton.hover({ force: true });
			await expect(featureMenu).toBeVisible();
			// The hover branch schedules the hide 80 ms after the pointer leaves the button, the menu and the player.
			await page.mouse.move(0, 0);
			await expect(featureMenu).not.toBeVisible();
		});
		test("switching featureMenu.openType to hover should rebind the menu listeners without a reload", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await enableFeature(page, "screenshotButton.button.enabled");
			await setOption(page, "screenshotButton.button.placement", menu);
			const featureMenuButton = page.locator("#yte-feature-menu-button");
			const featureMenu = page.locator("#yte-feature-menu");
			await expect(featureMenuButton).toBeVisible();
			// The default open type is "click", so hovering must leave the menu closed.
			await featureMenuButton.hover({ force: true });
			await expectToStay(async () => await featureMenu.isVisible(), false, {
				durationMs: 1500,
				page
			});
			await page.mouse.move(0, 0);
			await setOption(page, "featureMenu.openType", "hover");
			await featureMenuButton.hover({ force: true });
			await expect(featureMenu).toBeVisible();
			await page.mouse.move(0, 0);
			await expect(featureMenu).not.toBeVisible();
			// Back to click: the hover listeners have to be taken down again, or a hover would still open the menu.
			await setOption(page, "featureMenu.openType", "click");
			await featureMenuButton.hover({ force: true });
			await expectToStay(async () => await featureMenu.isVisible(), false, {
				durationMs: 1500,
				page
			});
			await featureMenuButton.click();
			await expect(featureMenu).toBeVisible();
		});
		test("feature menu should close when clicking outside the menu and its button", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await enableFeature(page, "screenshotButton.button.enabled");
			await setOption(page, "screenshotButton.button.placement", menu);
			const featureMenuButton = page.locator("#yte-feature-menu-button");
			await expect(featureMenuButton).toBeVisible();
			await featureMenuButton.click();
			const featureMenu = page.locator("#yte-feature-menu");
			await expect(featureMenu).toBeVisible();
			// The click-outside listener sits on the document root, so any click off the button and the menu dismisses it.
			await page.locator("div#movie_player").click();
			await expect(featureMenu).not.toBeVisible();
		});
		test("clicking a feature menu item should run its action and flip its checked state", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await setOption(page, "loopButton.button.placement", menu);
			await enableFeature(page, "loopButton.button.enabled");
			const menuItem = page.locator("#yte-feature-loopButton-menuitem");
			await expect(menuItem).toBeAttached();
			await expect(menuItem).toHaveAttribute("aria-checked", "false");
			await clickFeatureMenuItem(page, watch, "yte-feature-loopButton-menuitem");
			// featureMenuClickListener is a separate path from the button click listener: it must run the feature and mark the item.
			await expect(page.locator("div#movie_player video")).toHaveJSProperty("loop", true);
			await expect(menuItem).toHaveAttribute("aria-checked", "true");
			await expect(menuItem).toHaveClass(/ytp-menuitem-checked/);
		});
		test("no feature menu button should be created on shorts", async ({ page }) => {
			await navigateToPageType(page, shorts);
			// enableFeatureMenuButton bails on every non-watch page, so neither the button nor the menu is ever built.
			await expectToStay(async () => await page.locator("#yte-feature-menu-button").count(), 0, {
				page
			});
			await expect(page.locator("#yte-feature-menu")).not.toBeAttached();
		});
	});
	test.describe("buttonPlacement", () => {
		test.describe("fullscreen", () => {
			test("should move loop button from left to right controls when entering fullscreen and back when exiting", async ({
				page
			}) => {
				await navigateToPageType(page, watch);
				await setOption(page, "loopButton.button.placement", left);
				await setOption(page, "loopButton.button.fullscreenPlacement", right);
				await enableFeature(page, "loopButton.button.enabled");
				await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", left);
				await toggleFullscreen(page, true);
				await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", right);
				await toggleFullscreen(page, false);
				await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", left);
			});
			test("should not move loop button when fullscreenPlacement is same", async ({ page }) => {
				await navigateToPageType(page, watch);
				await setOption(page, "loopButton.button.placement", right);
				await setOption(page, "loopButton.button.fullscreenPlacement", "same");
				await enableFeature(page, "loopButton.button.enabled");
				await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", right);
				await toggleFullscreen(page, true);
				await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", right);
				await toggleFullscreen(page, false);
				await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", right);
			});
			test("should move screenshot button to feature menu when entering fullscreen and back when exiting", async ({
				page
			}) => {
				await navigateToPageType(page, watch);
				await setOption(page, "screenshotButton.button.placement", left);
				await setOption(page, "screenshotButton.button.fullscreenPlacement", "feature_menu");
				await enableFeature(page, "screenshotButton.button.enabled");
				await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", left);
				await toggleFullscreen(page, true);
				await expectFeatureButtonToBeFalsy(page, "yte-feature-screenshotButton-button");
				await expectFeatureMenuItemToBeTruthy(page, "yte-feature-screenshotButton-menuitem");
				await toggleFullscreen(page, false);
				await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", left);
				await expectFeatureMenuItemToBeFalsy(page, "yte-feature-screenshotButton-menuitem");
			});
			test("should move screenshot button from below player to left controls when entering fullscreen and back when exiting", async ({
				page
			}) => {
				await navigateToPageType(page, watch);
				await setOption(page, "screenshotButton.button.placement", below);
				await setOption(page, "screenshotButton.button.fullscreenPlacement", left);
				await enableFeature(page, "screenshotButton.button.enabled");
				await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
				await toggleFullscreen(page, true);
				await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", left);
				await toggleFullscreen(page, false);
				await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
			});
			test("should apply a fullscreenPlacement changed after the button was already placed", async ({
				page
			}) => {
				await navigateToPageType(page, watch);
				await setOption(page, "loopButton.button.placement", left);
				await setOption(page, "loopButton.button.fullscreenPlacement", "same");
				await enableFeature(page, "loopButton.button.enabled");
				await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", left);
				// Only the fullscreen placement changes, so the button is not re-added: the tracked config must be patched in place.
				await setOption(page, "loopButton.button.fullscreenPlacement", right);
				await toggleFullscreen(page, true);
				await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", right);
				await toggleFullscreen(page, false);
				await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", left);
			});
			// Every button a feature declares carries a fullscreenPlacement key and hands it to the controller through
			// the same path, so the key is exercised once per button here, from the metadata, rather than in each
			// feature's own spec.
			for (const button of featureButtons) {
				test(`should honour the fullscreenPlacement of ${button.name}`, async ({ page }) => {
					await navigateToPageType(page, watch);
					await buttonPreconditions[button.featureId]?.(page);
					await setOption(page, button.placementKey, left);
					await setOption(page, button.fullscreenPlacementKey, right);
					await enableFeature(page, button.enabledKey);
					await expectFeatureButtonToBeIn(page, button.buttonId, left);
					await toggleFullscreen(page, true);
					await expectFeatureButtonToBeIn(page, button.buttonId, right);
					await toggleFullscreen(page, false);
					await expectFeatureButtonToBeIn(page, button.buttonId, left);
				});
			}
		});
		test.describe("normal", () => {
			for (const placement of [left, right, below] as const) {
				test(`should place screenshot button in ${placement}`, async ({ page }) => {
					await navigateToPageType(page, watch);
					await setOption(page, "screenshotButton.button.placement", placement);
					await enableFeature(page, "screenshotButton.button.enabled");
					await expectFeatureButtonToBeTruthy(page, "yte-feature-screenshotButton-button");
					await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", placement);
					if (placement === below) {
						// The below player container must not swallow page clicks while the buttons inside it stay interactive.
						await expect(page.locator(placementSelectors.below_player)).toHaveCSS(
							"pointer-events",
							"none"
						);
						await expect(page.locator("#yte-feature-screenshotButton-button")).toHaveCSS(
							"pointer-events",
							"auto"
						);
					}
				});
			}
		});
		test.describe("shouldRender gating", () => {
			/**
			 * `volumeBoostButton` is the shipped shouldRender gate: it only exists in per_video mode,
			 * so `volumeBoost.mode` is the settings toggle that gates it. The placement pass compares
			 * tracked state and DOM presence, so before the gate became part of that comparison the
			 * mode flip short-circuited as "unchanged" and left the landed button on the page.
			 */
			test("should remove a landed button when its gating setting flips off and re-add it when it flips back", async ({
				page
			}) => {
				await navigateToPageType(page, watch);
				await setOption(page, "volumeBoost.mode", "per_video");
				await enableFeature(page, "volumeBoost.enabled");
				await expectFeatureButtonToBeTruthy(page, "yte-feature-volumeBoostButton-button");
				await setOption(page, "volumeBoost.mode", "global");
				await expectFeatureButtonToBeFalsy(page, "yte-feature-volumeBoostButton-button");
				await setOption(page, "volumeBoost.mode", "per_video");
				await expectFeatureButtonToBeTruthy(page, "yte-feature-volumeBoostButton-button");
			});
		});
	});
	test.describe("order", () => {
		/**
		 * Placement used to be a blind `container.append`, so arrival order *was* the visible order.
		 * These five are enabled in reverse of the declared order on purpose: with append-only
		 * placement the row comes out backwards, and because the features register concurrently it
		 * also came out differently on every page load - the report behind this fix.
		 */
		const rightControlButtons: readonly AllButtonNames[] = [
			"loopButton",
			"monoToStereoButton",
			"screenshotButton",
			"copyTimestampUrlButton",
			"flipVideoHorizontalButton"
		];
		test("several right-control buttons keep their declared order whatever order they enable in", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			const entries = await inDeclaredOrder(rightControlButtons);
			for (const entry of [...entries].reverse()) {
				await setOption(page, entry.placementKey, right);
				await enableFeature(page, entry.enabledKey);
			}
			await expectDomOrder(
				page,
				placementSelectors[right],
				entries.map((e) => e.buttonId)
			);

			// A reload replays the cold-load path, where every feature places its buttons as its
			// chunk lands. The row has to come out identical there too.
			await page.reload();
			await waitForExtensionReady(page);
			await expectDomOrder(
				page,
				placementSelectors[right],
				entries.map((e) => e.buttonId)
			);
		});
		test("several feature menu items keep their declared order whatever order they enable in", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			const entries = await inDeclaredOrder([
				"loopButton",
				"screenshotButton",
				"copyTimestampUrlButton"
			]);
			for (const entry of [...entries].reverse()) {
				await setOption(page, entry.placementKey, menu);
				await enableFeature(page, entry.enabledKey);
			}
			await expectDomOrder(
				page,
				"#yte-panel-menu",
				entries.map((entry) => `yte-feature-${entry.name}-menuitem`)
			);
		});
	});
	test.describe("below player container", () => {
		test("container is centred on the player and follows theater mode on watch", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await setOption(page, "screenshotButton.button.placement", below);
			await enableFeature(page, "screenshotButton.button.enabled");
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
			await expectContainerToMatchPlayer(page);
			await enableFeature(page, "automaticTheaterMode.enabled");
			await expect
				.poll(
					async () =>
						page.evaluate(
							() =>
								document
									.querySelector("ytd-watch-flexy, ytd-watch-grid")
									?.hasAttribute("theater") ?? false
						),
					{
						timeout: 15000
					}
				)
				.toBe(true);
			await expectContainerToMatchPlayer(page);
		});
		test("container must not duplicate when several below-player features place at once", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await setOption(page, "screenshotButton.button.placement", below);
			await setOption(page, "loopButton.button.placement", below);
			await enableFeature(page, "screenshotButton.button.enabled");
			await enableFeature(page, "loopButton.button.enabled");
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
			await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", below);
			// A reload replays the cold-load path where the registry enables every
			// configured below-player feature at once; the concurrent placements used
			// to race the container's creation (each one missed the still-detached
			// container) and every racer landed its own copy, stacking empty 48px
			// bands that pushed the below-player section down.
			await page.reload();
			await waitForExtensionReady(page);
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
			await expectFeatureButtonToBeIn(page, "yte-feature-loopButton-button", below);
			await expect(page.locator("#yte-button-container")).toHaveCount(1);
		});
		// #1535: yt-navigate-start stops the placement observers, and the post-navigation placement
		// pass resolves a surviving container's buttons as "unchanged", so nothing used to re-arm
		// them - theater toggles and mini player exits went unobserved for the rest of the session.
		test("container re-homes with the player after an SPA navigation when theater toggles", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await setOption(page, "screenshotButton.button.placement", below);
			await enableFeature(page, "screenshotButton.button.enabled");
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
			await expectContainerToMatchPlayer(page);
			// A genuine in-page navigation: the container and its button survive it, which is
			// exactly what used to leave the observers stopped with nobody re-arming them.
			await spaNavigateToRelatedVideo(page);
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
			await setTheaterMode(page, true);
			await expectContainerToMatchPlayer(page);
			await setTheaterMode(page, false);
			await expectContainerToMatchPlayer(page);
		});
		test("container geometry stays page-sized while the mini player is active", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await setOption(page, "screenshotButton.button.placement", below);
			await enableFeature(page, "screenshotButton.button.enabled");
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
			await expectContainerToMatchPlayer(page);
			const before = await readContainerInlineGeometry(page);
			expect(before.width).not.toBe("");
			await openExtensionMiniPlayer(page);
			// The player-move resize fires a geometry sync; a sync that wrote the overlay's rect
			// would replace the page-sized inline styles with the mini player's (the stale
			// 400px / margin-left styles in #1535), so the styles must come through unchanged.
			await page.waitForTimeout(1500);
			expect(await readContainerInlineGeometry(page)).toEqual(before);
			await closeExtensionMiniPlayer(page);
			await expectContainerToMatchPlayer(page);
		});
		test("container tracks the player after the mini player closes across an SPA navigation", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await setOption(page, "screenshotButton.button.placement", below);
			await enableFeature(page, "screenshotButton.button.enabled");
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
			await expectContainerToMatchPlayer(page);
			// The report's sequence: mini player open, then an in-page navigation, then the mini
			// player closes. The geometry bake-in (open) plus the stopped observers (navigation)
			// used to leave the container at the mini player's geometry for the rest of the session.
			await openExtensionMiniPlayer(page);
			await spaNavigateToRelatedVideo(page);
			await expect(page.locator("html")).toHaveClass(new RegExp(MINI_PLAYER_ACTIVE_CLASS), {
				timeout: 15000
			});
			await closeExtensionMiniPlayer(page);
			await expectContainerToMatchPlayer(page);
		});
	});
	test.describe("tooltips", () => {
		test("hovering a player controls button should show its tooltip inside the player and remove it on pointer out", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await setOption(page, "screenshotButton.button.placement", right);
			await enableFeature(page, "screenshotButton.button.enabled");
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", right);
			const button = page.locator("#yte-feature-screenshotButton-button");
			const title = await button.getAttribute("data-title");
			expect(title).toBeTruthy();
			await ensurePlayerControlsVisible(page, watch);
			await button.hover();
			const tooltip = page.locator("#yte-feature-screenshotButton-tooltip");
			await expect(tooltip).toBeAttached();
			await expect(tooltip).toHaveText(title!);
			// Buttons inside the player chrome anchor their tooltip on the player, not on the body.
			await expect
				.poll(async () => await getTooltipParent(page, "yte-feature-screenshotButton-tooltip"))
				.toBe("movie_player");
			await page.mouse.move(0, 0);
			await expect(tooltip).not.toBeAttached();
		});
		test("hovering a below player button should attach its tooltip to the document body", async ({
			page
		}) => {
			await navigateToPageType(page, watch);
			await setOption(page, "screenshotButton.button.placement", below);
			await enableFeature(page, "screenshotButton.button.enabled");
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", below);
			const button = page.locator("#yte-feature-screenshotButton-button");
			const title = await button.getAttribute("data-title");
			expect(title).toBeTruthy();
			await button.hover();
			const tooltip = page.locator("#yte-feature-screenshotButton-tooltip");
			await expect(tooltip).toBeAttached();
			await expect(tooltip).toHaveText(title!);
			await expect
				.poll(async () => await getTooltipParent(page, "yte-feature-screenshotButton-tooltip"))
				.toBe("BODY");
			await page.mouse.move(0, 0);
			await expect(tooltip).not.toBeAttached();
		});
	});
	test.describe("page restore", () => {
		test("extension should re-initialise after a browser back navigation", async ({ page }) => {
			await navigateToPageType(page, watch);
			await setOption(page, "screenshotButton.button.placement", left);
			await enableFeature(page, "screenshotButton.button.enabled");
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", left);
			await navigateToPageType(page, home);
			await page.goBack();
			await waitForExtensionReady(page);
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", left, {
				timeout: 30000
			});
			// A live placement change only lands when the restore re-registered the storage listener.
			await setOption(page, "screenshotButton.button.placement", right);
			await expectFeatureButtonToBeIn(page, "yte-feature-screenshotButton-button", right, {
				timeout: 30000
			});
		});
	});
});

/** Closes it through the overlay's own close button and waits for the player back in the page shell. */
async function closeExtensionMiniPlayer(page: Page): Promise<void> {
	await page
		.locator(`#${MINI_PLAYER_CLOSE_ID}`)
		.evaluate((el) => (el as HTMLButtonElement).click());
	await expect(page.locator("html")).not.toHaveClass(new RegExp(MINI_PLAYER_ACTIVE_CLASS), {
		timeout: 15000
	});
	await expect(page.locator(`#${MINI_PLAYER_OVERLAY_ID} div#movie_player`)).not.toBeAttached();
	await expect(page.locator("ytd-player div#movie_player")).toBeAttached({ timeout: 15000 });
}
async function expectContainerToMatchPlayer(page: Page): Promise<void> {
	await expect
		.poll(
			async () =>
				page.evaluate((selector) => {
					const container = document.querySelector(selector);
					const player = document.querySelector("#movie_player");
					if (!container || !player) return false;
					const containerRect = container.getBoundingClientRect();
					const playerRect = player.getBoundingClientRect();
					return (
						Math.abs(containerRect.left - playerRect.left) <= 1 &&
						Math.abs(containerRect.width - playerRect.width) <= 1
					);
				}, placementSelectors.below_player),
			{ timeout: 10000 }
		)
		.toBe(true);
}
/**
 * Waits for every wanted element to land, then requires them in exactly `wanted` order. Polling
 * rather than a single read: the buttons are placed by separate config writes and settle a beat
 * apart, and the order only means anything once all of them are in.
 */
async function expectDomOrder(page: Page, rootSelector: string, wanted: string[]): Promise<void> {
	await expect
		.poll(async () => readDomOrder(page, rootSelector, wanted), { timeout: 20000 })
		.toEqual(wanted);
}
/** Returns the id of the tooltip's parent element, falling back to its tag name (the body branch of createTooltip). */
async function getTooltipParent(page: Page, tooltipId: string): Promise<null | string> {
	return page.evaluate((id) => {
		const parent = document.getElementById(id)?.parentElement ?? null;
		if (!parent) return null;
		return parent.id || parent.tagName;
	}, tooltipId);
}
/**
 * The named buttons ordered the way their feature metadata declares them: `buttonOrder`, then the
 * feature id, then the button's index within its feature. Derived from the metadata here rather
 * than read from the product's own comparator, so a bug in that comparator cannot make this test
 * agree with it.
 */
async function inDeclaredOrder(names: readonly AllButtonNames[]): Promise<FeatureButtonEntry[]> {
	const all = await loadAllFeatureMetadata();
	const keyOf = (name: AllButtonNames): readonly [number, string, number] => {
		const metadata = all.find((entry) => entry.button?.names.includes(name));
		const index = metadata?.button?.names.indexOf(name) ?? 0;
		return [metadata?.buttonOrder ?? 0, metadata?.id ?? "", index];
	};
	const ordered = [...names].sort((a, b) => {
		const [aOrder, aId, aIndex] = keyOf(a);
		const [bOrder, bId, bIndex] = keyOf(b);
		if (aOrder !== bOrder) return aOrder - bOrder;
		if (aId !== bId) return aId < bId ? -1 : 1;
		return aIndex - bIndex;
	});
	return ordered.map((name) => {
		const entry = featureButtons.find((button) => button.name === name);
		if (!entry) throw new Error(`no declared button named ${name}`);
		return entry;
	});
}
/** Opens the extension's mini player through its button (manual override): the player moves into the floating overlay. */
async function openExtensionMiniPlayer(page: Page): Promise<void> {
	await enableFeature(page, "miniPlayer.enabled");
	await expect(page.locator(`#${MINI_PLAYER_SENTINEL_ID}`)).toBeAttached({ timeout: 30000 });
	await enableFeature(page, "miniPlayerButton.button.enabled");
	await setOption(page, "miniPlayerButton.button.placement", right);
	await clickFeatureButton(page, watch, "yte-feature-miniPlayerButton-button", right);
	await expect(page.locator("html")).toHaveClass(new RegExp(MINI_PLAYER_ACTIVE_CLASS), {
		timeout: 15000
	});
	await expect(page.locator(`#${MINI_PLAYER_OVERLAY_ID} div#movie_player`)).toBeAttached({
		timeout: 15000
	});
}

/**
 * The container's inline geometry - the exact values `syncContainerGeometry` writes and the
 * ones left stale in #1535. Read from the styles, not the rect, so a page-layout shift while
 * the mini player is up cannot masquerade as (or hide) a geometry write.
 */
async function readContainerInlineGeometry(
	page: Page
): Promise<{ marginLeft: string; width: string }> {
	return page.evaluate(() => {
		const container = document.getElementById("yte-button-container") as HTMLDivElement | null;
		return {
			marginLeft: container?.style.marginLeft ?? "",
			width: container?.style.width ?? ""
		};
	});
}

/** The ids in `wanted`, in the order they appear under `rootSelector`; ids outside `wanted` are ignored. */
async function readDomOrder(page: Page, rootSelector: string, wanted: string[]): Promise<string[]> {
	return page.evaluate(
		({ rootSelector, wanted }) => {
			const root = document.querySelector(rootSelector);
			if (!root) return [];
			return Array.from(root.querySelectorAll("[id]"))
				.map((element) => element.id)
				.filter((id) => wanted.includes(id));
		},
		{ rootSelector, wanted }
	);
}

/** Puts the player into (or out of) theater mode through YouTube's own size button. */
async function setTheaterMode(page: Page, desired: boolean): Promise<void> {
	if ((await isInTheaterMode(page)) === desired) return;
	await page.locator("button.ytp-size-button").evaluate((el) => (el as HTMLButtonElement).click());
	await expect.poll(async () => isInTheaterMode(page), { timeout: 10000 }).toBe(desired);
}

async function toggleFullscreen(page: Page, fullscreen: boolean): Promise<void> {
	await page.locator("div#movie_player").hover();
	await toggleFullscreenWithForeground(page, fullscreen, () =>
		page.locator("button.ytp-fullscreen-button").click()
	);
	await waitForFullscreenState(page, fullscreen);
}

/**
 * A toggle click carrying the foreground guarantee Chromium needs: YouTube's
 * `requestFullscreen` is denied unless the browser window is OS-active, and every suite worker
 * opens at identical window coordinates, so a parallel navigation can steal the foreground between
 * our click and YouTube's handler — the toggle then never engages and `ytd-app[fullscreen]` never
 * appears (reproduced whenever a parallel navigation lands between the click and the handler).
 * So bring the page to front and let the window
 * settle immediately before each click; if the attribute still has not flipped within ~3 s, restore
 * the foreground and click once more, then let the caller's original assertion decide. Same shape as
 * `toggleFullscreenWithForeground` in `src/utils/_tests/fullscreen.ts`.
 */
async function toggleFullscreenWithForeground(
	page: Page,
	fullscreen: boolean,
	click: () => Promise<void>
): Promise<void> {
	/** Whether `ytd-app` already reports the wanted state, polled for at most ~3 s. */
	const stateMatches = async (): Promise<boolean> => {
		try {
			await waitForFullscreenState(page, fullscreen, 3000);
			return true;
		} catch {
			return false;
		}
	};
	await page.bringToFront();
	await page.waitForTimeout(150);
	await click();
	if (await stateMatches()) return;
	await page.bringToFront();
	await page.waitForTimeout(150);
	await click();
}

async function waitForFullscreenState(
	page: Page,
	fullscreen: boolean,
	timeout?: number
): Promise<void> {
	const ytdApp = page.locator("ytd-app");
	const options = timeout === undefined ? undefined : { timeout };
	if (fullscreen) {
		await expect(ytdApp).toHaveAttribute("fullscreen", "", options);
		return;
	}
	await expect(ytdApp).not.toHaveAttribute("fullscreen", "", options);
}
