import type { Page } from "@playwright/test";

import { metadata } from "@/src/features/hideTranslateComment/index.metadata";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { hasAuthState } from "@/src/utils/_tests/auth";
import { openShortsComments } from "@/src/utils/_tests/capabilities";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { installFixtureHTML } from "@/src/utils/_tests/fixtureHtml";
import {
	navigateToPageType,
	spaNavigateBack,
	spaNavigateToFirstVideo,
	spaNavigateToHome,
	spaNavigateToRelatedVideo
} from "@/src/utils/_tests/navigation";
import {
	loginRequiredPages,
	resolveNonTargetPage,
	resolvePageTypes
} from "@/src/utils/_tests/utils";
import {
	test,
	verifyNavigationPersistence,
	verifyNonTargetSilence,
	verifyReEnableCycle,
	verifyReloadPersistence
} from "@/tests/harness";

import { hideFeatureSelectors } from "./__generated__/hideFeatureSelectors";

const {
	hideTranslateComment: { bodyClass, selectors }
} = hideFeatureSelectors;

const { channel_videos: channelVideos, home, watch } = pageTypeRecord;

const injectedTranslateButtonSelector =
	"#yte-test-translate-button-host ytd-tri-state-button-view-model.translate-button";
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const nonTargetPage = resolveNonTargetPage(metadata.dependencies);

/**
 * The real translate button only renders for comments written in another language, so the selector assertions
 * would otherwise iterate over zero elements and assert nothing. Injecting one makes the check deterministic.
 */
async function injectTranslateButton(page: Page): Promise<void> {
	await installFixtureHTML(page);
	await page.evaluate(() => {
		const host = document.createElement("div");
		host.id = "yte-test-translate-button-host";
		setFixtureHTML(
			host,
			`<ytd-tri-state-button-view-model class="translate-button">Translate to English</ytd-tri-state-button-view-model>`
		);
		document.body.appendChild(host);
	});
}

test.describe("hideTranslateComment", () => {
	/** Shorts keep their comments behind the action-bar button; open them so the element checks see real buttons. */
	const bringCommentsOnScreen = async (page: Page) => {
		if (new URL(page.url()).pathname.startsWith("/shorts/")) await openShortsComments(page);
	};
	const assertOn = async (page: Page) => {
		await bringCommentsOnScreen(page);
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		// The feature's rule targets every match, so all of them go display:none while it is on;
		// YouTube's own hiding of some real buttons cannot contradict that.
		await expectElementsHidden(page, selectors);
	};
	const assertOff = async (page: Page) => {
		await expectBodyWithoutClass(page, bodyClass);
		if ((await page.locator(selectors.join(", ")).count()) > 0) {
			// YouTube hides some translate buttons for its own reasons, so with real buttons on the
			// page only one visible is owed; with none loaded the class check is the whole assertion.
			await expectElementsNotHidden(page, selectors, { mode: "any" });
		}
	};
	const subject = { assertOff, assertOn };

	for (const pageType of testPages) {
		test(`hides translate comment button on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType, ["translateComments"]);
			await enableFeature(page, "hideTranslateComment.enabled");
			await expectBodyWithClass(page, bodyClass);
			await injectTranslateButton(page);
			await expectElementsHidden(page, selectors, { requireMatch: true });
		});
		test(`shows translate comment button when disabled on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await disableFeature(page, "hideTranslateComment.enabled");
			await expectBodyWithoutClass(page, bodyClass);
			await injectTranslateButton(page);
			// Scoped to the injected button: real translate buttons can be display:none for YouTube's own reasons.
			await expectElementsNotHidden(page, [injectedTranslateButtonSelector], {
				requireMatch: true
			});
		});
		test(`hides the real translate comment button on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType, ["translateComments"]);
			// The capability check put the comments on screen, so a real button is on the page to
			// assert on. YouTube hides some translate buttons for its own reasons, so the visible
			// sides owe one button while the hidden side owes all of them.
			await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
			await enableFeature(page, "hideTranslateComment.enabled");
			await expectBodyWithClass(page, bodyClass);
			await expectElementsHidden(page, selectors, { requireMatch: true });
			await disableFeature(page, "hideTranslateComment.enabled");
			await expectBodyWithoutClass(page, bodyClass);
			await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
		});
		test(`hides translate comment after navigation on ${pageType}`, async ({ page }) => {
			await verifyNavigationPersistence(
				page,
				pageType,
				"hideTranslateComment",
				{ ...subject, requirements: ["translateComments"] },
				(navPage) => spaNavigateToRelatedVideo(navPage)
			);
		});
		test(`persists hide after full page reload on ${pageType}`, async ({ page }) => {
			await verifyReloadPersistence(page, pageType, "hideTranslateComment", {
				...subject,
				requirements: ["translateComments"]
			});
		});
		test(`re-applies after disable then re-enable on ${pageType}`, async ({ page }) => {
			await verifyReEnableCycle(page, pageType, "hideTranslateComment", {
				...subject,
				requirements: ["translateComments"]
			});
		});
	}

	test(`drops the hide class when SPA navigating off ${watch} and restores it on return`, async ({
		page
	}) => {
		test.skip(
			!hasAuthState() && loginRequiredPages.includes(home),
			`the in-page hop lands on ${home}, which requires login`
		);
		await navigateToPageType(page, watch);
		await enableFeature(page, "hideTranslateComment.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		// Leaving watch in-page must run the includePages gate, otherwise the class stays and hides translate buttons elsewhere.
		await spaNavigateToHome(page);
		await expectBodyWithoutClass(page, bodyClass, { timeout: 15000 });
		await spaNavigateBack(page, "watch");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
	});
	test(`applies the hide class when SPA navigating from ${channelVideos} to a watch page`, async ({
		page
	}) => {
		await navigateToPageType(page, channelVideos);
		await enableFeature(page, "hideTranslateComment.enabled");
		// The feature is gated to watch, so nothing is applied while the channel page is showing.
		await expectBodyWithoutClass(page, bodyClass);
		// Arriving at watch without a document load is the only path that goes through updateFeatureOnNavigation.
		await spaNavigateToFirstVideo(page);
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await injectTranslateButton(page);
		await expectElementsHidden(page, selectors, { requireMatch: true });
	});
	test(`should not hide translate comment on non-target page`, async ({ page }) => {
		await verifyNonTargetSilence(page, nonTargetPage!, "hideTranslateComment", subject);
	});
});
