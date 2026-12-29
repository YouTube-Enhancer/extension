import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/automaticallyDisableClosedCaptions/index.metadata";
import { expectToStay } from "@/src/utils/_tests/assertions";
import { navigateToCaptionedPage, spaNavigateToCaptionedVideo } from "@/src/utils/_tests/captions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import {
	disableFeature,
	enableFeature,
	expectFeatureSilentOnNonTargetPage
} from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import { reloadPage } from "@/src/utils/_tests/navigation";
import { hoverTooltipText, setCheckbox } from "@/src/utils/_tests/options";
import {
	ensureCaptionsState,
	expectStableCaptionsState,
	getCaptionsState,
	waitForCaptionsAvailable
} from "@/src/utils/_tests/player";
import { resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	expect,
	optionsTest,
	test,
	verifyDefaults,
	verifyNavigationPersistence
} from "@/tests/harness";

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const { home, watch } = pageTypeRecord;
// The feature watches the first 15 s of the video for captions YouTube turns on late; the wait has to outlast that.
const disableTimeout = 20000;
// The rendered options labels the conflict test drives; they come from the same locale entries the metadata points at.
const autoDisableLabel = localeText(
	"settings.sections.miscellaneous.settings.automaticallyDisableClosedCaptions.enable.label"
);
const autoEnableLabel = localeText(
	"settings.sections.miscellaneous.settings.automaticallyEnableClosedCaptions.enable.label"
);
const autoDisableTitle = localeText(
	"settings.sections.miscellaneous.settings.automaticallyDisableClosedCaptions.enable.title"
);
const autoEnableConflictReason = localeText(
	"pages.options.notifications.error.optionConflict"
).replace("{{OPTION}}", autoEnableLabel);

test.describe("automaticallyDisableClosedCaptions", () => {
	const assertOn = async (page: Page) => {
		await expectStableCaptionsState(page, false, { timeout: disableTimeout });
	};
	const subject = {
		assertOn,
		setup: async (page: Page) => {
			test.skip(!(await waitForCaptionsAvailable(page)), "this video offers no captions");
			test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
		}
	};

	for (const pageType of testPages) {
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await navigateToCaptionedPage(page, pageType);
			test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
			await enableFeature(page, "automaticallyDisableClosedCaptions.enabled");
			await expectStableCaptionsState(page, false, { timeout: disableTimeout });
			await disableFeature(page, "automaticallyDisableClosedCaptions.enabled");
			await expectStableCaptionsState(page, true);
			await enableFeature(page, "automaticallyDisableClosedCaptions.enabled");
			await expectStableCaptionsState(page, false, { timeout: disableTimeout });
		});
	}

	// Off by default: nothing is enabled and no config is written, so the disable retry must never
	// start and the captions the viewer turned on have to stay on. Watch only: the feature has no
	// live/VOD branch and the live fixture costs up to 120 s.
	test(`does not disable captions by default on ${watch}`, async ({ page }) => {
		// The disable retry outlasts this window by a wide margin (60 s), so a feature that
		// shipped enabled would be caught clicking the captions off here.
		await verifyDefaults(page, watch, {
			...subject,
			assertOff: async (page) => {
				await expectToStay(async () => getCaptionsState(page), true, {
					durationMs: 5000,
					intervalMs: 500,
					page
				});
			}
		});
	});

	// The cases below run on watch only: the feature has no live/VOD branch (index.ts has no page checks) and the live fixture costs up to 120 s.
	// onEnable returns early when aria-pressed is already "false" (index.ts:39-41), so this covers that branch, not an actual toggle.
	test(`does not toggle captions when they are already off on ${watch}`, async ({ page }) => {
		await navigateToCaptionedPage(page, watch);
		test.skip((await getCaptionsState(page)) === null, "the captions button reports no state");
		test.skip(!(await waitForCaptionsAvailable(page)), "this video offers no captions");
		test.skip(!(await ensureCaptionsState(page, false)), "captions could not be turned off");
		await enableFeature(page, "automaticallyDisableClosedCaptions.enabled");
		await expectStableCaptionsState(page, false, { timeout: disableTimeout });
	});
	test(`disables captions after navigation on ${watch}`, async ({ page }) => {
		await navigateToCaptionedPage(page, watch);
		test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
		await enableFeature(page, "automaticallyDisableClosedCaptions.enabled");
		await expectStableCaptionsState(page, false, { timeout: disableTimeout });
		// The feature's startup run ends once captions have stayed off for two attempts; a caption turned on before
		// that would be taken for YouTube's late restore and turned off again.
		await expectToStay(async () => getCaptionsState(page), false, {
			durationMs: 2000,
			intervalMs: 500,
			page
		});
		// Turn captions back on so the navigation has something to disable, then navigate in-page: onNavigate only
		// runs on a real SPA navigation, and navigateToPageType would be a document load that re-runs onEnable.
		test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
		await spaNavigateToCaptionedVideo(page);
		await expectStableCaptionsState(page, false, { timeout: disableTimeout });
	});
	// On live the post-reload navigateToPageType goes back to the channel URL and opens whatever live video it finds, discarding the reloaded page.
	test(`persists after full page reload on ${watch}`, async ({ page }) => {
		await navigateToCaptionedPage(page, watch);
		test.skip(!(await ensureCaptionsState(page, false)), "captions could not be turned off");
		await enableFeature(page, "automaticallyDisableClosedCaptions.enabled");
		await expectStableCaptionsState(page, false, { timeout: disableTimeout });
		// The feature's startup run ends once captions have stayed off for two attempts; a caption turned on before
		// that would be taken for YouTube's late restore and turned off again.
		await expectToStay(async () => getCaptionsState(page), false, {
			durationMs: 2000,
			intervalMs: 500,
			page
		});
		// Leave captions on so YouTube restores them after the reload; otherwise onEnable takes its early return and
		// the assertion below would hold even if the feature did nothing.
		test.skip(!(await ensureCaptionsState(page, true)), "captions could not be turned on");
		await reloadPage(page, watch);
		test.skip(!(await waitForCaptionsAvailable(page)), "this video offers no captions");
		await expectStableCaptionsState(page, false, { timeout: disableTimeout });
	});

	test(`does not re-enable captions on disable when they were off before enabling on ${watch}`, async ({
		page
	}) => {
		await navigateToCaptionedPage(page, watch);
		test.skip(!(await ensureCaptionsState(page, false)), "captions could not be turned off");
		await enableFeature(page, "automaticallyDisableClosedCaptions.enabled");
		await expectStableCaptionsState(page, false, { timeout: disableTimeout });
		await disableFeature(page, "automaticallyDisableClosedCaptions.enabled");
		// onEnable recorded captions as already off, so onDisable has nothing to restore and must leave the subtitles
		// button alone; a single poll would sample before an unguarded click could land.
		await expectToStay(async () => getCaptionsState(page), false, {
			durationMs: 4000,
			intervalMs: 500,
			page
		});
	});
	// Captions are left off on purpose: YouTube carries that choice into the next video, so onNavigate has to keep
	// them off instead of clicking the button again.
	test(`keeps captions disabled after an in-page navigation to another video on ${watch}`, async ({
		page
	}) => {
		await verifyNavigationPersistence(
			page,
			watch,
			"automaticallyDisableClosedCaptions",
			subject,
			(navPage) => spaNavigateToCaptionedVideo(navPage)
		);
	});
});
optionsTest.describe("automaticallyDisableClosedCaptions options", () => {
	optionsTest(
		"conflict checkbox is disabled and shows the reason while auto-enable CC is on",
		async ({ page }) => {
			const autoDisableCheckbox = page.getByLabel(autoDisableLabel, { exact: true });
			await expect(autoDisableCheckbox).toBeEnabled({ timeout: 15000 });
			const tooltip = async () => hoverTooltipText(page, autoDisableLabel);
			await expect.poll(tooltip).toContain(autoDisableTitle);
			await setCheckbox(page, autoEnableLabel, true);
			await expect(autoDisableCheckbox).toBeDisabled();
			// The reason is printed under the control; the tooltip keeps the standard description.
			await expect(page.getByText(autoEnableConflictReason, { exact: true })).toBeVisible();
			await expect.poll(tooltip).toContain(autoDisableTitle);
			await setCheckbox(page, autoEnableLabel, false);
			await expect(autoDisableCheckbox).toBeEnabled();
			await expect(page.getByText(autoEnableConflictReason, { exact: true })).toHaveCount(0);
			await expect.poll(tooltip).toContain(autoDisableTitle);
		}
	);
});

test(`enabling on ${home}, a non-target page, raises no errors`, async ({ page }) => {
	await expectFeatureSilentOnNonTargetPage(
		page,
		"automaticallyDisableClosedCaptions.enabled",
		home
	);
});
