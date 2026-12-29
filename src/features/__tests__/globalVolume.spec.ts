import type { PageType } from "@/src/features/_registry/types";

import { metadata } from "@/src/features/globalVolume/index.metadata";
import { metadata as rememberVolumeMetadata } from "@/src/features/rememberVolume/index.metadata";
import { expectToStay } from "@/src/utils/_tests/assertions";
import { pageTypeRecord, volume } from "@/src/utils/_tests/constants";
import {
	disableFeature,
	enableFeature,
	expectFeatureSilentOnNonTargetPage,
	setOption
} from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import {
	navigateToPageType,
	reloadPage,
	spaNavigateToRelatedVideo
} from "@/src/utils/_tests/navigation";
import { hoverTooltipText, setCheckbox } from "@/src/utils/_tests/options";
import { getCurrentVolume, isPlayerMuted, mutePlayer, setVolume } from "@/src/utils/_tests/player";
import { resolvePageTypes } from "@/src/utils/_tests/utils";
import { expect, optionsTest, test, verifyReEnableCycle } from "@/tests/harness";
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const { home, shorts, watch } = pageTypeRecord;
// live takes exactly the same `isWatchPage() || isLivePage() -> #movie_player` branch as watch (index.ts:12), so it adds no coverage while each navigateToPageType(live) re-runs the channel scan with a 120 s budget.
const nonLiveTestPages: readonly PageType[] = [watch, shorts];
// A second volume that differs from the shared `volume` constant, so an edit while the feature runs is observable.
const updatedVolume = 40;
// The configured volume is applied through the player retry seam (applyVolume), which allows up
// to 15 s for the player to be ready and the write to stick. Every volume poll in this file waits
// on that apply (or on a direct set that is no slower), so its ceiling must outlast the apply
// budget - otherwise a loaded player that applies late reads as a failure the product then
// recovers from on its own retry: the one-retry flake seen under full-suite load.
const APPLY_VOLUME_TIMEOUT = 20000;
// The rendered options labels and conflict copy the options case drives, from the locale entries the metadata uses.
const globalVolumeAmountLabel = localeText("settings.sections.globalVolume.settings.amount.label");
const globalVolumeConflictReason = localeText(
	"pages.options.extras.optionDisabled.specificOption.globalVolume"
);
const globalVolumeLabel = localeText("settings.sections.globalVolume.enable.label");
const globalVolumeTitle = localeText("settings.sections.globalVolume.enable.title");
const rememberVolumeLabel = localeText(
	"settings.sections.miscellaneous.settings.rememberVolume.enable.label"
);
test.describe("globalVolume", () => {
	for (const pageType of testPages) {
		test(`should set global volume to ${volume} when enabled on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await setOption(page, "globalVolume.volume", volume);
			await enableFeature(page, "globalVolume.enabled");
			await expect
				.poll(async () => getCurrentVolume(page, pageType), {
					intervals: [200],
					timeout: APPLY_VOLUME_TIMEOUT
				})
				.toBe(volume);
		});
	}

	for (const pageType of nonLiveTestPages) {
		test(`re-applies volume after disable then re-enable on ${pageType}`, async ({ page }) => {
			// Captured before the feature runs, so the off-assert can compare against the volume it restores.
			let original: null | number = null;
			await verifyReEnableCycle(page, pageType, "globalVolume", {
				assertOff: async (assertPage) => {
					// restorePlayerVolume puts back the exact volume captured before the feature ran, so assert that value
					// instead of "anything but the configured one", which also passes when getCurrentVolume returns null.
					await expect
						.poll(async () => getCurrentVolume(assertPage, pageType), {
							intervals: [200],
							timeout: APPLY_VOLUME_TIMEOUT
						})
						.toBe(original);
				},
				assertOn: async (assertPage) => {
					await expect
						.poll(async () => getCurrentVolume(assertPage, pageType), {
							intervals: [200],
							timeout: APPLY_VOLUME_TIMEOUT
						})
						.toBe(volume);
				},
				setup: async (setupPage) => {
					await setOption(setupPage, "globalVolume.volume", volume);
					original = await getCurrentVolume(setupPage, pageType);
					expect(original).not.toBeNull();
				}
			});
		});
		// On live this would not test a reload at all: the post-reload navigateToPageType re-runs the channel scan and opens another live video.
		test(`persists volume after full page reload on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await setOption(page, "globalVolume.volume", volume);
			await enableFeature(page, "globalVolume.enabled");
			await expect
				.poll(async () => getCurrentVolume(page, pageType), {
					intervals: [200],
					timeout: APPLY_VOLUME_TIMEOUT
				})
				.toBe(volume);
			await reloadPage(page, pageType);
			await expect
				.poll(async () => getCurrentVolume(page, pageType), {
					intervals: [200],
					timeout: APPLY_VOLUME_TIMEOUT
				})
				.toBe(volume);
		});
	}

	// Watch only: with enabled=false the orchestrator never calls enableFeature/navigateFeature, so getPlayerContainer and its watch/live vs shorts branch are never reached.
	test(`should not set global volume when disabled on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		// Own both sides of the comparison: the volume the feature would apply if it ran, and the one the player is on.
		await setOption(page, "globalVolume.volume", volume);
		await setVolume(page, 55, watch);
		await disableFeature(page, "globalVolume.enabled");
		await expectToStay(async () => getCurrentVolume(page, watch), 55, { page });
	});

	// Watch only: spaNavigateToRelatedVideo is the only genuine in-page navigation available, and on shorts the same
	// round trip would be another document load, which the reload test already covers.
	test(`should persist volume after navigation on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "globalVolume.volume", volume);
		await enableFeature(page, "globalVolume.enabled");
		await expect
			.poll(async () => getCurrentVolume(page, watch), {
				intervals: [200],
				timeout: APPLY_VOLUME_TIMEOUT
			})
			.toBe(volume);
		// Move the player off the configured volume so the final assertion can only pass because onNavigate re-applied it.
		await setVolume(page, 55, watch);
		await expect
			.poll(async () => getCurrentVolume(page, watch), {
				intervals: [200],
				timeout: APPLY_VOLUME_TIMEOUT
			})
			.toBe(55);
		await spaNavigateToRelatedVideo(page);
		await expect
			.poll(async () => getCurrentVolume(page, watch), {
				intervals: [200],
				timeout: APPLY_VOLUME_TIMEOUT
			})
			.toBe(volume);
	});

	test.describe("feature conflicts", () => {
		type DisabledWhenCondition = { equals: boolean; feature: string; setting: string };

		function getCheckboxDisabledWhen(
			settings: readonly Record<string, unknown>[]
		): readonly DisabledWhenCondition[] | undefined {
			for (const node of settings) {
				if (node.component === "checkbox")
					return node.disabledWhen as readonly DisabledWhenCondition[] | undefined;
				if (node.type === "group" && Array.isArray(node.children)) {
					const result = getCheckboxDisabledWhen(
						node.children as readonly Record<string, unknown>[]
					);
					if (result) return result;
				}
			}
			return undefined;
		}

		test.describe("globalVolume vs rememberVolume", () => {
			test("disabledWhen metadata cross-references are configured correctly", () => {
				const globalVolDisabledWhen = getCheckboxDisabledWhen(metadata.settings);
				expect(globalVolDisabledWhen).toBeDefined();
				expect(globalVolDisabledWhen![0]).toMatchObject({
					equals: true,
					feature: "rememberVolume",
					setting: "rememberVolume.enabled"
				});

				const rememberVolDisabledWhen = getCheckboxDisabledWhen(rememberVolumeMetadata.settings);
				expect(rememberVolDisabledWhen).toBeDefined();
				expect(rememberVolDisabledWhen![0]).toMatchObject({
					equals: true,
					feature: "globalVolume",
					setting: "globalVolume.enabled"
				});
			});

			test("globalVolume overrides rememberVolume when enabled last on watch", async ({ page }) => {
				await navigateToPageType(page, watch);
				await enableFeature(page, "rememberVolume.enabled");
				await setVolume(page, 50, watch);
				await expect
					.poll(() => getCurrentVolume(page, watch), {
						intervals: [200],
						timeout: APPLY_VOLUME_TIMEOUT
					})
					.toBe(50);

				await setOption(page, "globalVolume.volume", volume);
				await enableFeature(page, "globalVolume.enabled");
				await expect
					.poll(() => getCurrentVolume(page, watch), {
						intervals: [200],
						timeout: APPLY_VOLUME_TIMEOUT
					})
					.toBe(volume);
			});
		});
	});

	// Watch only: setPlayerVolume is page agnostic once getPlayerContainer resolved a player.
	test(`unmutes the player when applying the global volume on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "globalVolume.volume", volume);
		await mutePlayer(page);
		await enableFeature(page, "globalVolume.enabled");
		await expect
			.poll(async () => getCurrentVolume(page, watch), {
				intervals: [200],
				timeout: APPLY_VOLUME_TIMEOUT
			})
			.toBe(volume);
		// Setting a volume on a muted player would leave it silent, so the applied volume alone proves nothing.
		await expect
			.poll(async () => isPlayerMuted(page), { intervals: [200], timeout: APPLY_VOLUME_TIMEOUT })
			.toBe(false);
	});
	test(`applies a new globalVolume.volume while the feature is already enabled on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "globalVolume.volume", volume);
		await enableFeature(page, "globalVolume.enabled");
		await expect
			.poll(async () => getCurrentVolume(page, watch), {
				intervals: [200],
				timeout: APPLY_VOLUME_TIMEOUT
			})
			.toBe(volume);
		// Editing the number on the options page while a video is playing has to reach the player.
		await setOption(page, "globalVolume.volume", updatedVolume);
		await expect
			.poll(async () => getCurrentVolume(page, watch), {
				intervals: [200],
				timeout: APPLY_VOLUME_TIMEOUT
			})
			.toBe(updatedVolume);
	});
});
optionsTest.describe("globalVolume options", () => {
	optionsTest(
		"globalVolume settings are disabled and show the reason while rememberVolume is enabled",
		async ({ page }) => {
			const globalVolumeCheckbox = page.getByLabel(globalVolumeLabel, { exact: true });
			const globalVolumeAmount = page.getByLabel(globalVolumeAmountLabel, { exact: true });
			await expect(globalVolumeCheckbox).toBeEnabled({ timeout: 15000 });
			const checkboxTooltip = async () => hoverTooltipText(page, globalVolumeLabel);
			const amountReason = async () => hoverTooltipText(page, globalVolumeAmountLabel);
			const amountParentReason = localeText("pages.options.extras.optionDisabled.singular").replace(
				"{{OPTION}}",
				globalVolumeLabel
			);
			await expect.poll(checkboxTooltip).toContain(globalVolumeTitle);
			await setCheckbox(page, rememberVolumeLabel, true);
			// This rendered state is what stops a user creating the volume conflict in the first place.
			await expect(globalVolumeCheckbox).toBeDisabled();
			// The checkbox reason is printed under it; its tooltip keeps the standard description.
			// (The amount below has no printed reason, so its tooltip carries the gate instead.)
			await expect(page.getByText(globalVolumeConflictReason, { exact: true })).toBeVisible();
			await expect.poll(checkboxTooltip).toContain(globalVolumeTitle);
			await expect(globalVolumeAmount).toBeDisabled();
			await expect.poll(amountReason).toMatch(globalVolumeConflictReason);
			await setCheckbox(page, rememberVolumeLabel, false);
			await expect(globalVolumeCheckbox).toBeEnabled();
			await expect.poll(checkboxTooltip).toContain(globalVolumeTitle);
			await expect(globalVolumeAmount).toBeDisabled();
			await expect.poll(amountReason).toMatch(amountParentReason);
		}
	);
});

test(`enabling on ${home}, a non-target page, raises no errors`, async ({ page }) => {
	await expectFeatureSilentOnNonTargetPage(page, "globalVolume.enabled", home);
});
