import type { FrameLocator, Page } from "@playwright/test";

import type { Nullable } from "@/src/types";

import { metadata } from "@/src/features/hideArtificialIntelligence/index.metadata";
import {
	expectBodyWithClass,
	expectBodyWithoutClass,
	expectElementsHidden,
	expectElementsNotHidden,
	expectInjectedSelectorsToMatch
} from "@/src/utils/_tests/assertions";
import { hasAuthState } from "@/src/utils/_tests/auth";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { installFixtureHTML } from "@/src/utils/_tests/fixtureHtml";
import {
	navigateToLiveOrSkip,
	navigateToPageType,
	spaNavigateBack,
	spaNavigateToHome
} from "@/src/utils/_tests/navigation";
import { loginRequiredPages, resolvePageTypes } from "@/src/utils/_tests/utils";
import {
	expect,
	test,
	verifyNavigationPersistence,
	verifyReloadPersistence
} from "@/tests/harness";

import { hideFeatureSelectors } from "./__generated__/hideFeatureSelectors";

const {
	hideArtificialIntelligence: { bodyClass, selectors }
} = hideFeatureSelectors;

const testPages = resolvePageTypes(metadata.dependencies?.includePages);
const { home, watch } = pageTypeRecord;

const aiHostId = "yte-test-ai-host";
const chatBannerId = "yte-test-live-chat-ai-banner";
const chatControlId = "yte-test-live-chat-control";
/** Id of the style element the feature injects into the chat document; inlined so the spec does not have to
 * import the feature module (which touches browser only globals) into the Node side of the test. */
const chatStyleId = "yte-hide-ai-chat";
const aiControlSelector = `#${aiHostId} .yte-test-ai-control`;
/** The Shorts "More actions" trailing button shares the Ask button's container class, so it proves the icon scoping. */
const shortsMoreActionsSelector = `#${aiHostId} .yte-test-shorts-more-actions`;
/** History/trending suggestions share the dropdown with the Ask section and must survive its hiding. */
const suggestionHistorySelector = `#${aiHostId} .yte-test-suggestion-history`;
const menuMarginHostId = "yte-test-menu-margin-host";
const menuMarginSelector = `#${menuMarginHostId} ytd-menu-renderer[has-items] yt-button-shape.ytd-menu-renderer`;
/** Every feature selector scoped to the injected host, so no assertion can accidentally observe YouTube's own markup. */
const injectedSelectors = selectors.map((selector) => `#${aiHostId} ${selector}`);
/**
 * Taken from the generated selector so the synthetic button carries exactly the glyph the feature CSS looks for.
 * The search glyph is matched by prefix (`d^=`): YouTube serves path variants whose tails diverge per browser
 * cohort (probed 2026-12-29: exact-string match hit in Chromium, missed in Firefox; a 120-char prefix hits both).
 */
const [, aiButtonGlyph = ""] =
	/path\[d\^?="([^"]+)"\]/.exec(
		selectors.find((selector) => selector.startsWith("button-view-model")) ?? ""
	) ?? [];
/** Shorts Ask glyph, extracted the same way from its trailing-button selector. */
const [, shortsAiButtonGlyph = ""] =
	/path\[d\^?="([^"]+)"\]/.exec(
		selectors.find((selector) => selector.startsWith(".ytdShortsPlayerControlsTrailingButton")) ??
			""
	) ?? [];

/**
 * Computed `display` of every element matching the feature selectors, in document order. Used as a baseline so the
 * disabled state can be compared against how the page looked before the feature ever ran, instead of assuming the
 * matched elements are visible (YouTube hides plenty of them for its own reasons).
 */
async function getSelectorDisplays(page: Page): Promise<string[]> {
	return page.evaluate(
		(list) =>
			list.flatMap((selector) =>
				Array.from(
					document.querySelectorAll<HTMLElement>(selector),
					(element) => getComputedStyle(element).display
				)
			),
		[...selectors]
	);
}
/**
 * None of the 16 declared AI selectors reliably matches a real watch page, so one synthetic element per selector is
 * injected. The trailing control element matches none of them and proves the rule stays scoped.
 *
 * YouTube runs Polymer with ShadyDOM, so every `ytd-*` custom element stamps its own template into its light DOM the
 * moment it is connected and drops whatever children were parsed into it beforehand. Custom-element parents are
 * therefore connected first and only filled once they are upgraded, which is what `addChild` below does.
 *
 */
async function injectAiMarkup(page: Page): Promise<void> {
	await installFixtureHTML(page);
	await page.evaluate(
		({ glyph, hostId, shortsGlyph }) => {
			const addChild = (
				parent: Element,
				tag: string,
				attributes: Array<[string, string]> = []
			): HTMLElement => {
				const element = document.createElement(tag);
				for (const [name, value] of attributes) element.setAttribute(name, value);
				parent.appendChild(element);
				// YouTube's own stylesheet hides several of these by default (an engagement panel is stamped with
				// visibility="ENGAGEMENT_PANEL_VISIBILITY_HIDDEN", for one), so the stand-ins are forced visible. The
				// feature's `display: none !important` has to beat this inline display for the hide to register.
				element.style.display = "block";
				return element;
			};
			const host = document.createElement("div");
			host.id = hostId;
			document.body.appendChild(host);
			// Plain elements are never upgraded, so they can be parsed in one go.
			appendFixtureHTML(
				host,
				`
					<div id="expandable-metadata"><span has-video-summary></span></div>
					<div id="video-summary"><span has-video-summary></span></div>
					<span class="ytSearchboxComponentReportButton"></span>
					<span class="ytSearchboxComponentAiSuggestionsContainer"></span>
					<div class="ytdShortsPlayerControlsTrailingButton"><svg><path d="${shortsGlyph}"></path></svg></div>
					<div class="ytdShortsPlayerControlsTrailingButton yte-test-shorts-more-actions"><svg><path d="M12 4a2 2 0 100 4 2 2 0 000-4Zm0 6a2 2 0 100 4 2 2 0 000-4Zm0 6a2 2 0 100 4 2 2 0 000-4Z"></path></svg></div>
					<div class="ytSearchboxComponentSuggestionsContainer"><div><div class="yte-test-suggestion-history">history</div><div><h2 class="ytSearchboxComponentSuggestionsHeader">Ask YouTube</h2><div><div class="ytSuggestionComponentSuggestion"><svg><path d="${glyph}"></path></svg></div></div></div></div></div>
					<span class="yte-test-ai-control"></span>
				`
			);
			appendFixtureHTML(
				addChild(host, "yt-button-view-model"),
				`<span class="you-chat-entrypoint-button"></span>`
			);
			appendFixtureHTML(
				addChild(host, "yt-player-quick-action-buttons"),
				`<span class="you-chat-entrypoint-button"></span>`
			);
			addChild(host, "ytd-engagement-panel-section-list-renderer", [["target-id", "PAyouchat"]]);
			appendFixtureHTML(
				addChild(host, "button-view-model"),
				`<svg><path d="${glyph}"></path></svg>`
			);
			addChild(host, "yt-video-description-youchat-section-view-model");
			const chatFrame = addChild(host, "ytd-live-chat-frame");
			addChild(chatFrame, "yt-live-chat-banner-renderer");
			appendFixtureHTML(
				chatFrame,
				`<span class="yte-test-ai-summary"></span><span class="yte-test-generative"></span>`
			);
			addChild(chatFrame, "ytd-engagement-panel-section-list-renderer", [
				["target-id", "PAyouchat"]
			]);
		},
		{ glyph: aiButtonGlyph, hostId: aiHostId, shortsGlyph: shortsAiButtonGlyph }
	);
}
/**
 * Appends the probe banner to the live chat document and reads back, in the same round trip, the display the chat
 * document computes for it. The live chat app strips foreign nodes out of its body within a few hundred ms, so a
 * banner appended by one call is already gone by the time a separate assertion looks for it - measuring inside the
 * same evaluate (and re-creating the probe on every poll) is what makes the check observable at all.
 *
 * `control` is an element no injected rule matches; without it a chat stylesheet that happened to hide unknown
 * elements would make the banner assertion pass for the wrong reason.
 */
async function measureChatBannerDisplay(
	chatFrame: FrameLocator
): Promise<Nullable<{ bannerHidden: boolean; controlHidden: boolean; hasStyle: boolean }>> {
	try {
		return await chatFrame.locator("body").evaluate(
			(body, { bannerId, controlId, styleId }) => {
				const { ownerDocument: chatDocument } = body;
				const probe = (id: string, tag: string): HTMLElement => {
					const existing = chatDocument.getElementById(id);
					if (existing) return existing;
					const created = chatDocument.createElement(tag);
					created.id = id;
					body.appendChild(created);
					return created;
				};
				const banner = probe(bannerId, "yt-live-chat-banner-renderer");
				const control = probe(controlId, "yte-test-live-chat-control");
				const displayOf = (element: HTMLElement) =>
					chatDocument.defaultView?.getComputedStyle(element).display ?? "";
				return {
					bannerHidden: displayOf(banner) === "none",
					controlHidden: displayOf(control) === "none",
					hasStyle: chatDocument.getElementById(styleId) !== null
				};
			},
			{ bannerId: chatBannerId, controlId: chatControlId, styleId: chatStyleId }
		);
	} catch {
		// The chat frame can be between documents, which detaches the body handle; the next poll retries.
		return null;
	}
}
/** True when every element of the snapshot still carries the display it had when it was taken. */
async function selectorsRestoredToSnapshot(page: Page): Promise<boolean> {
	return page.evaluate(() => {
		const { __yteSelectorBaseline: baseline } = window as unknown as {
			__yteSelectorBaseline?: Map<HTMLElement, string>;
		};
		if (!baseline) return false;
		for (const [element, display] of baseline) {
			// A node YouTube recycled out of the document has nothing left to restore.
			if (!element.isConnected) continue;
			if (getComputedStyle(element).display !== display) return false;
		}
		return true;
	});
}

/**
 * Records each currently matching element and its display on the page itself, for the restore check in the
 * toggle-cycle test. Comments keep rendering while that test runs, so a flat array snapshot fails on elements
 * that arrive after it instead of on a restore failure; keyed by element identity, newcomers do not count
 * and a baseline element left hidden still does.
 */
async function snapshotSelectorDisplays(page: Page): Promise<void> {
	await page.evaluate(
		(list) => {
			const matches = list.flatMap((selector) =>
				Array.from(document.querySelectorAll<HTMLElement>(selector))
			);
			(
				window as unknown as { __yteSelectorBaseline?: Map<HTMLElement, string> }
			).__yteSelectorBaseline = new Map(
				matches.map((element) => [element, getComputedStyle(element).display])
			);
		},
		[...selectors]
	);
}

test.describe("hideArtificialIntelligence", () => {
	const assertOn = async (page: Page) => {
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await expectElementsHidden(page, selectors);
	};
	const subject = { assertOn };

	for (const pageType of testPages) {
		test(`hides AI elements on ${pageType}`, async ({ page }) => {
			test.skip(
				!hasAuthState() && loginRequiredPages.includes(pageType),
				`${pageType} requires login`
			);
			await navigateToPageType(page, pageType);
			await enableFeature(page, "hideArtificialIntelligence.enabled");
			await expectBodyWithClass(page, bodyClass);
			await expectElementsHidden(page, selectors);
		});
	}

	test("hides every declared AI selector against synthetic markup on watch", async ({ page }) => {
		await navigateToPageType(page, watch);
		await disableFeature(page, "hideArtificialIntelligence.enabled");
		await injectAiMarkup(page);
		await expectInjectedSelectorsToMatch(page, injectedSelectors);
		// Baseline: nothing the feature targets is hidden before it runs, so the hidden assertion below can only be its doing.
		await expectElementsNotHidden(page, injectedSelectors);
		await enableFeature(page, "hideArtificialIntelligence.enabled");
		await expectBodyWithClass(page, bodyClass);
		await expectElementsHidden(page, injectedSelectors);
		// A sibling matching none of the selectors must keep its display, so the rule cannot be hiding the whole subtree.
		await expectElementsNotHidden(page, [aiControlSelector], { requireMatch: true });
		// The Shorts "More actions" trailing button shares the Ask container class and must survive the icon-scoped rule.
		await expectElementsNotHidden(page, [shortsMoreActionsSelector], { requireMatch: true });
		// History suggestions share the dropdown with the Ask section and must survive its hiding.
		await expectElementsNotHidden(page, [suggestionHistorySelector], { requireMatch: true });
	});
	test("preserves menu button spacing when enabled on watch", async ({ page }) => {
		await navigateToPageType(page, watch);
		await disableFeature(page, "hideArtificialIntelligence.enabled");
		await page.evaluate((hostId) => {
			const host = document.createElement("div");
			host.id = hostId;
			document.body.appendChild(host);
			// ytd-menu-renderer stamps its own template - including the yt-button-shape the feature targets - into its
			// light DOM as soon as it is connected, so the element under test is YouTube's own and carries YouTube's
			// own spacing. A hand-written yt-button-shape child would be dropped by that same stamping.
			const menu = document.createElement("ytd-menu-renderer");
			menu.setAttribute("has-items", "");
			host.appendChild(menu);
		}, menuMarginHostId);
		const menuButton = page.locator(menuMarginSelector);
		await expect(menuButton).toBeAttached();
		// YouTube's own stylesheet spaces the button away from its neighbour; without that baseline the 0px below
		// would be indistinguishable from the button never having had a margin.
		const baselineMargin = await menuButton.evaluate(
			(element) => getComputedStyle(element).marginLeft
		);
		expect(baselineMargin).not.toBe("0px");
		await enableFeature(page, "hideArtificialIntelligence.enabled");
		// Hiding AI must not change the spacing of unrelated menu buttons.
		await expect(menuButton).toHaveCSS("margin-left", baselineMargin);
	});
	test("hides the live chat AI summary banner inside the chat iframe on live", async ({ page }) => {
		await navigateToLiveOrSkip(page);
		await enableFeature(page, "hideArtificialIntelligence.enabled");
		await expectBodyWithClass(page, bodyClass);
		const chatFrame = page.frameLocator("ytd-live-chat-frame iframe#chatframe");
		// The chat DOM lives in a same-origin iframe the embedded script never runs in, so the feature injects its own
		// style element into the frame document instead of relying on the top document body class.
		await expect(chatFrame.locator(`style#${chatStyleId}`)).toBeAttached({ timeout: 15000 });
		// A real AI summary banner only shows up on some streams, so the banner is synthesised inside the chat
		// document. The live chat app removes foreign children of its body again within a few hundred ms, so the
		// probe has to be created and measured inside one evaluate rather than appended once and asserted on
		// separately - which is what made the previous version of this assertion look for a node that was gone.
		await expect
			.poll(async () => measureChatBannerDisplay(chatFrame), { timeout: 20000 })
			.toEqual({ bannerHidden: true, controlHidden: false, hasStyle: true });
	});

	// onEnable/onDisable only add/remove a body class and there is no onNavigate hook or page-specific branch,
	// so the navigation, reload and toggle cycles are exercised on watch only instead of on all 11 pages.
	test("hides elements after navigation on watch", async ({ page }) => {
		await verifyNavigationPersistence(
			page,
			watch,
			"hideArtificialIntelligence",
			subject,
			async (navPage) => {
				await navigateToPageType(navPage, home);
				await navigateToPageType(navPage, watch);
			}
		);
	});
	test("keeps the hide across in-page navigation to home and back on watch", async ({ page }) => {
		await navigateToPageType(page, watch);
		await enableFeature(page, "hideArtificialIntelligence.enabled");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		// Real SPA hops, so the navigation manager recomputes the signature and re-runs the include/exclude gate.
		// The feature declares no includePages, so the class has to survive both directions.
		await spaNavigateToHome(page);
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
		await spaNavigateBack(page, "watch");
		await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
	});
	test("persists hide after full page reload on watch", async ({ page }) => {
		await verifyReloadPersistence(page, watch, "hideArtificialIntelligence", subject);
	});
	test("re-applies after disable then re-enable on watch", async ({ page }) => {
		await navigateToPageType(page, watch);
		// The restore check compares against this snapshot, so the elements it measures have to exist
		// first: captured before YouTube renders them, the snapshot is empty and the check asserts
		// nothing. Comments keep rendering during the test, so the snapshot is kept per element on the
		// page rather than as a flat array - a newcomer between the steps is not a restore failure.
		// A page that never matches the selectors has nothing to restore and skips instead.
		let baselineDisplays = await getSelectorDisplays(page);
		const baselineDeadline = Date.now() + 20_000;
		while (!baselineDisplays.length && Date.now() < baselineDeadline) {
			await page.waitForTimeout(500);
			baselineDisplays = await getSelectorDisplays(page);
		}
		test.skip(
			!baselineDisplays.length,
			"no element on this watch page matches the feature selectors, so there is no baseline to restore"
		);
		await snapshotSelectorDisplays(page);
		await enableFeature(page, "hideArtificialIntelligence.enabled");
		await expectBodyWithClass(page, bodyClass);
		await expectElementsHidden(page, selectors);
		await disableFeature(page, "hideArtificialIntelligence.enabled");
		await expectBodyWithoutClass(page, bodyClass);
		await expect.poll(() => selectorsRestoredToSnapshot(page)).toBe(true);
		await enableFeature(page, "hideArtificialIntelligence.enabled");
		await expectBodyWithClass(page, bodyClass);
		await expectElementsHidden(page, selectors);
	});
});
