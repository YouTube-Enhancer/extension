import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/hideNewBadge/index.metadata";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden,
	expectElementsNotHidden,
	expectToStay
} from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import {
	navigateToLiveOrSkip,
	navigateToPageType,
	reloadPage,
	spaNavigateBack,
	spaNavigateToHome,
	spaNavigateToRelatedVideo
} from "@/src/utils/_tests/navigation";
import { ensureNewBadgeSubject } from "@/src/utils/_tests/newBadge";
import { resolveNonTargetPage, resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	test,
	verifyDefaults,
	verifyNavigationPersistence,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence
} from "@/tests/harness";

import { hideFeatureSelectors } from "./__generated__/hideFeatureSelectors";

const {
	hideNewBadge: { bodyClass, selectors }
} = hideFeatureSelectors;

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);
const { watch } = pageTypeRecord;

test.describe("hideNewBadge", () => {
	const assertOn = async (page: Page) => {
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		// Vacuous on a load with no badge; the subject describe below owns the non-vacuous assertions.
		await expectElementsHidden(page, selectors);
	};
	const assertOff = (page: Page) => expectBodyWithoutClass(page, bodyClass);
	const subject = { assertOff, assertOn };

	for (const pageType of testPages) {
		test(`hides elements after navigation on ${pageType}`, async ({ page }) => {
			await verifyNavigationPersistence(page, pageType, "hideNewBadge", subject, (navPage) =>
				spaNavigateToRelatedVideo(navPage)
			);
		});
		test(`persists hide after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "hideNewBadge", subject);
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "hideNewBadge", subject);
		});
		test(`does not have body class by default on ${pageType}`, async ({ page }) => {
			await verifyDefaults(page, pageType, subject);
		});
	}

	test(`drops the hide class when SPA navigating off ${watch} and restores it on return`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "hideNewBadge.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		// In-page navigation drives yt-navigate-start/finish, so the includePages gate is re-evaluated without a document load.
		await spaNavigateToHome(page);
		await expectBodyWithoutClass(page, bodyClass, { timeout: 15000 });
		await spaNavigateBack(page, "watch");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		// The related list re-renders on the way back, so the subject is re-established before the effect is re-asserted.
		await ensureNewBadgeSubject(page);
		await expectElementsHidden(page, selectors, { mode: "all", requireMatch: true });
	});
	test(`does not hide the New badge on a live stream watch page`, async ({ page }) => {
		// A live /watch URL resolves to the "live" page type, which includePages ["watch"] excludes; the
		// body class below is the assertion that must hold when the fixture channel has no stream.
		await navigateToLiveOrSkip(page);
		await enableFeature(page, "hideNewBadge.enabled");
		await expectToStay(
			async () =>
				page.evaluate((className) => document.body.classList.contains(className), bodyClass),
			false,
			{ page }
		);
		await expectElementsNotHidden(page, selectors);
	});
	test(`should not hide the New badge on non-target page`, async ({ page }) => {
		// The feature hides through the body class alone, so the absent class is the whole assertion here.
		await verifyNonTargetSilence(page, nonTargetPage!, "hideNewBadge", subject);
	});
});

test.describe("hideNewBadge New badge subject", () => {
	test("shows the New badge in the related sidebar while the feature is off", async ({ page }) => {
		await navigateToPageType(page, watch);
		await ensureNewBadgeSubject(page);
		// Control: a badge is on screen before the feature is ever enabled.
		await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
	});
	test("hides the New badge when enabled and restores it when disabled", async ({ page }) => {
		await navigateToPageType(page, watch);
		await ensureNewBadgeSubject(page);
		await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
		await enableFeature(page, "hideNewBadge.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expectElementsHidden(page, selectors, { mode: "all", requireMatch: true });
		await disableFeature(page, "hideNewBadge.enabled");
		await expectBodyWithoutClass(page, bodyClass, { timeout: 15000 });
		await expectElementsNotHidden(page, selectors, { mode: "all", requireMatch: true });
	});
	test("keeps the New badge hidden after a full page reload", async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "hideNewBadge.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		// The reload drops any grafted subject, so it is re-established against the fresh document.
		await reloadPage(page, watch);
		await ensureNewBadgeSubject(page);
		await expectElementsHidden(page, selectors, { mode: "all", requireMatch: true });
	});
});
