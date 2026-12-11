/**
 * Capture passes for Crowdin context screenshots: the options page section by section
 * (defaults and all-features-on), every custom select's open dropdown, the in-player
 * feature menu, one hover shot per player button tooltip, and each button's toggled state.
 *
 * Every image is an element screenshot (never a page clip), and tag positions are computed
 * from viewport rects measured in the same evaluate that scans the text. Scrolling shifts
 * all rects equally, so the item-minus-origin delta the tags are built from is stable across
 * the screenshot that follows.
 */

import type { BrowserContext, Locator, Page } from "@playwright/test";

import {
	collectPaths,
	loadDefaultConfig,
	setFeatureValue,
	setOption
} from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import { listFeatureButtons, loadAllFeatureMetadata } from "@/src/utils/_tests/metadata";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { setCheckbox } from "@/src/utils/_tests/options";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";

import {
	type MatchIndex,
	matchText,
	normalizeText,
	type Rect,
	type ScanResult,
	scanRootInPage
} from "./matching";

export type Capture = {
	/** A tooltip-replica image for copy that only exists in a native title attribute -
	 * dropped when the same string already shows as visible text elsewhere. */
	fallback?: boolean;
	name: string;
	png: Buffer;
	/** Tag rects in uploaded-image pixels; kind records whether the region shows the text
	 * (`text`) or only the control the copy belongs to (`attr`). */
	tags: { key: string; kind: "attr" | "text"; rect: Rect }[];
	/** Visible texts no locale value matched - the debugging trail for coverage gaps. */
	unmatched: string[];
};

const log = (message: string) => console.log(`[crowdin] ${message}`);

/**
 * YouTube's actions row holds the save-to-Watch-Later button no other pass scans: its label
 * lives there, and each click flips the button's tooltip to the saved or failed message. A
 * second click restores whatever the first one wrote (when logged in), leaving the account
 * as it was.
 */
export async function captureActionsRow(
	page: Page,
	index: MatchIndex,
	seenTitles: Set<string>
): Promise<Capture[]> {
	await ensureEvalShim(page);
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	const row = page.locator("ytd-watch-metadata ytd-menu-renderer");
	try {
		await row.waitFor({ state: "visible", timeout: 15_000 });
	} catch {
		log("warning: watch actions row never appeared; skipping save-button strings");
		return captures;
	}
	await addCapture(captures, usedNames, "Watch actions row", row, index);
	const wrapper = row.locator(".yte-save-to-watch-later-button").first();
	if (!(await wrapper.isVisible().catch(() => false))) {
		log("warning: save-to-Watch-Later button not in the actions row");
		return captures;
	}
	// The interactive element is the button inside the wrapper; clicking the wrapper itself
	// does not reach the handler.
	const inner = wrapper.locator("button").first();
	const button = (await inner.isVisible().catch(() => false)) ? inner : wrapper;
	// Bubble the button now, while its title reads the save label - the flow below swaps
	// it to the remove label and back, and both strings need a photographable state.
	captures.push(...(await captureTitleBubbles(page, index, seenTitles)));
	const tooltip = page.locator("#yte-feature-saveToWatchLaterButton-tooltip");
	// The result lands as a success snackbar (saved/removed) or, when the request fails, as a
	// tooltip the failure handler pins to the button - poll for either and return the text.
	const snackbar = page.locator("snackbar-view-model");
	const captureResult = async () => {
		// Twenty seconds: the Innertube client's first boot alone can eat fifteen before the
		// blocked request even fails.
		const deadline = Date.now() + 20_000;
		while (Date.now() < deadline) {
			const snack = snackbar.last();
			if ((await snackbar.count()) > 0 && (await snack.isVisible().catch(() => false))) {
				const text = (await snack.textContent().catch(() => null))?.trim() ?? "";
				if (text) {
					await addCapture(captures, usedNames, `Save to Watch Later - ${text}`, snack, index);
					return text;
				}
			}
			if ((await tooltip.count()) > 0 && (await tooltip.isVisible().catch(() => false))) {
				const text = (await tooltip.textContent().catch(() => null))?.trim() ?? "";
				if (text) {
					await addCapture(captures, usedNames, `Save to Watch Later - ${text}`, tooltip, index);
					return text;
				}
			}
			await page.waitForTimeout(200);
		}
		return "";
	};
	const settleSnackbars = async () => {
		await snackbar
			.last()
			.waitFor({ state: "hidden", timeout: 6_000 })
			.catch(() => {});
	};
	const blockEdits = () =>
		page.route("**/youtubei/v1/browse/edit_playlist*", async (route) => {
			await new Promise((resolve) => setTimeout(resolve, 1_500));
			// A clean HTTP error, not an abort: an aborted transport poisons the Innertube
			// client's playlist-id cache, after which even unblocked removes fail with
			// "playlist does not exist".
			await route.fulfill({
				body: JSON.stringify({ error: "blocked by the crowdin capture script" }),
				contentType: "application/json",
				status: 500
			});
		});
	const savedVideo = localeText("pages.content.features.saveToWatchLaterButton.extras.savedVideo");
	const removedVideo = localeText(
		"pages.content.features.saveToWatchLaterButton.extras.removedVideo"
	);
	try {
		// 1) Blocked save: the failure tooltip carries failedToSave (its message is prefixed
		// with it), and nothing changes state.
		await blockEdits();
		await clearStrayTooltips(page);
		await button.click();
		const failedText = await captureResult();
		if (!failedText) log("warning: no snackbar or tooltip after the blocked save click");
		await page.unroute("**/youtubei/v1/browse/edit_playlist*");
		await settleSnackbars();
		// 2) The real save - the session is signed in, so this lands and flips the label.
		await clearStrayTooltips(page);
		await button.click();
		const savedText = await captureResult();
		await settleSnackbars();
		if (savedText !== savedVideo) {
			log("save did not reach a saved state; the remove-side strings need a signed-in session");
			return captures;
		}
		// The swap that re-labels the button to remove is async - give it a beat, then
		// photograph the row so removeVideo has a rect to sit in.
		await page.waitForTimeout(1_500);
		await addCapture(captures, usedNames, "Watch actions row (saved)", row, index);
		// Saved state: the same button now carries the remove label.
		captures.push(...(await captureTitleBubbles(page, index, seenTitles)));
		// 3) Blocked remove while still saved -> failedToRemove.
		await blockEdits();
		await clearStrayTooltips(page);
		await button.click();
		const removeFailed = await captureResult();
		if (!removeFailed) log("warning: no tooltip after the blocked remove click");
		await page.unroute("**/youtubei/v1/browse/edit_playlist*");
		await settleSnackbars();
		// 4) The real remove restores the account. An aborted request poisons the Innertube
		// client's playlist-id cache ("playlist does not exist"), so a failure here retries
		// on a fresh document where that cache starts over.
		const tryRemove = async () => {
			await clearStrayTooltips(page);
			await button.click();
			const text = await captureResult();
			await settleSnackbars();
			return text;
		};
		let removedText = await tryRemove();
		if (removedText !== removedVideo) {
			log("remove did not confirm; retrying on a fresh document");
			await page.reload({ waitUntil: "domcontentloaded" });
			await page.waitForSelector("html[yte-ready]", { timeout: 30_000 }).catch(() => {});
			// The reload replaced the document - the scan helper needs it defined again.
			await ensureEvalShim(page);
			await wrapper.waitFor({ state: "visible", timeout: 15_000 }).catch(() => {});
			await page.waitForTimeout(4_000);
			removedText = await tryRemove();
			if (removedText === savedVideo) removedText = await tryRemove();
		}
		if (removedText !== removedVideo) {
			log(
				`warning: could not confirm the restoring remove (got "${removedText || "nothing"}"); the video may still be in Watch later`
			);
		}
	} catch (error) {
		log(
			`warning: save-button flow failed (${error instanceof Error ? error.message : String(error)})`
		);
	}
	return captures;
}

/**
 * With saveAs=clipboard the screenshot button writes the image to the clipboard and
 * announces it in its own tooltip for a beat - the only place copiedToClipboard exists.
 * Runs on a watch page with the button already placed.
 */
export async function captureClipboardCopy(page: Page, index: MatchIndex): Promise<Capture[]> {
	await ensureEvalShim(page);
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	try {
		await setOption(page, "screenshotButton.saveAs", "clipboard");
		const button = page.locator("#yte-feature-screenshotButton-button");
		// Reveal the controls before waiting for the button: after a reload the controls are
		// hidden, and waiting first times out before the reveal ever runs.
		await ensurePlayerControlsVisible(page, "watch");
		await button.waitFor({ state: "visible", timeout: 8_000 });
		await clearStrayTooltips(page);
		await button.click();
		const tooltip = page.locator("#yte-feature-screenshotButton-tooltip");
		await tooltip.waitFor({ state: "visible", timeout: 5_000 }).catch(() => {});
		// The click's own hover creates the tooltip carrying the old label; the clipboard write
		// swaps it to the message a beat later - wait for that swap or the scan reads the label.
		const expected = localeText("pages.content.features.screenshotButton.extras.copiedToClipboard");
		let text = "";
		for (let poll = 0; poll < 50; poll++) {
			text = (await tooltip.count()) > 0 ? ((await tooltip.textContent())?.trim() ?? "") : "";
			if (text === expected) break;
			await page.waitForTimeout(100);
		}
		if (text !== expected) {
			log("warning: the clipboard announcement never replaced the screenshot label");
			return captures;
		}
		await addCapture(captures, usedNames, `Player button - ${text}`, tooltip, index);
	} catch (error) {
		log(
			`warning: clipboard copy capture failed (${error instanceof Error ? error.message : String(error)})`
		);
	}
	return captures;
}

/**
 * Opens the feature menu and screenshots it so each menu item label is tagged in context,
 * followed by the menu button's own tooltip. Expects {@link enableAllFeatures} to have
 * run; returns an empty array when no menu appears at all.
 */
export async function captureFeatureMenu(page: Page, index: MatchIndex): Promise<Capture[]> {
	await ensureEvalShim(page);
	// The volume boost button only renders in per-video mode (shouldRender), and global is
	// the shipped default. Set it here - after the all-on options capture, which needs
	// enabled+global to exist for the placement select's volumeBoostMode reason.
	await setOption(page, "volumeBoost.mode", "per_video");
	const menuButton = page.locator("#yte-feature-menu-button");
	try {
		await menuButton.waitFor({ state: "visible", timeout: 20_000 });
	} catch {
		log("warning: feature menu button never appeared; skipping the menu screenshot");
		return [];
	}
	// The menu (updateMenuSize sets an unbounded height) is taller than the windowed player,
	// and the player clips the overflow - the top items are invisible to users and absent
	// from the screenshot. Widening the viewport grows the column-width player (16:9) until
	// the whole menu fits; the original size is restored after the captures. (Theater mode
	// would do the same, but the modern layout's size button no longer identifies itself and
	// clicking it does nothing - probed and documented in the run logs.)
	const originalViewport = page.viewportSize() ?? { height: 720, width: 1280 };
	await page.setViewportSize({ height: 1400, width: 2200 });
	await page.waitForTimeout(1_200);
	const fits =
		(await page.evaluate(
			() => (document.querySelector("#movie_player")?.getBoundingClientRect().height ?? 0) > 500
		)) === true;
	if (!fits) log("warning: the player did not grow with the viewport; the menu may be clipped");
	await menuButton.click();
	const menu = page.locator("#yte-feature-menu");
	await menu.waitFor({ state: "visible", timeout: 5_000 });
	// Items are added asynchronously while features reconcile; wait for the count to settle.
	let previous = -1;
	let stableRounds = 0;
	for (let round = 0; round < 40 && stableRounds < 3; round++) {
		const current = await page.locator("#yte-panel-menu > .ytp-menuitem").count();
		stableRounds = current === previous ? stableRounds + 1 : 0;
		previous = current;
		await page.waitForTimeout(400);
	}
	log(`feature menu settled at ${previous} item(s)`);

	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	await addCapture(captures, usedNames, "Feature menu", menu, index);

	// A menu taller than its panel scrolls internally; the bottom items would otherwise be
	// measured outside the frame. Capture a second frame at the bottom scroll position.
	const scrolled = await page.evaluate(() => {
		for (const selector of ["#yte-feature-menu", "#yte-panel-menu"]) {
			const element = document.querySelector(selector);
			if (element && element.scrollHeight > element.clientHeight + 8) {
				element.scrollTop = element.scrollHeight;
				return true;
			}
		}
		return false;
	});
	if (scrolled) {
		await page.waitForTimeout(300);
		await addCapture(captures, usedNames, "Feature menu (scrolled)", menu, index);
		await page.evaluate(() => {
			for (const selector of ["#yte-feature-menu", "#yte-panel-menu"]) {
				const element = document.querySelector(selector);
				if (element) element.scrollTop = 0;
			}
		});
	}

	// The menu button's own tooltip carries the featureMenu label; capture it while the menu
	// still has items (it hides with the last one) before the player pass empties it.
	await ensurePlayerControlsVisible(page, "watch");
	await clearStrayTooltips(page);
	await menuButton.hover();
	const menuTooltip = page.locator("#yte-feature-featureMenu-tooltip");
	const menuTooltipShown = await menuTooltip
		.waitFor({ state: "visible", timeout: 3_000 })
		.then(() => true)
		.catch(() => false);
	if (menuTooltipShown) {
		const label = (await menuTooltip.textContent())?.trim() || "Feature menu";
		await addCapture(
			captures,
			usedNames,
			`Player button - ${label}`,
			page.locator("#movie_player"),
			index,
			[menuButton, menuTooltip]
		);
		// Close the menu so it cannot sit over the buttons the player pass hovers.
		await menuButton.click();
		await menu.waitFor({ state: "hidden", timeout: 3_000 }).catch(() => {});
	}
	// Restore the windowed layout - later passes expect it.
	await page.setViewportSize(originalViewport);
	await page.waitForTimeout(600);
	return captures;
}

/**
 * The file-format reason exists only while saveAs=clipboard (photographed while that state
 * is live, right after the clipboard pass), and the filename input is only editable while
 * saveAs=file - so: shoot the reason, switch back, then type a bogus placeholder to make
 * the template's error text render. Config writes need the watch page; the captures do not.
 */
export async function captureFilenameStates(
	optionsPage: Page,
	watchPage: Page,
	index: MatchIndex,
	seenTitles: Set<string>
): Promise<Capture[]> {
	await ensureEvalShim(optionsPage);
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	try {
		await optionsPage.bringToFront();
		await optionsPage.waitForTimeout(800);
		const buttonsSection = findSection(optionsPage, "Buttons settings");
		await addCapture(
			captures,
			usedNames,
			"Options - Buttons settings (save type)",
			buttonsSection,
			index
		);
		// saveAs is still clipboard here (the clipboard pass set it), so the filename input
		// is disabled and its save-type reason rides the row's tooltip - bubble it in state.
		captures.push(...(await captureTitleBubbles(optionsPage, index, seenTitles)));
		await setOption(watchPage, "screenshotButton.saveAs", "file");
		await optionsPage.waitForTimeout(800);
		const input = buttonsSection
			.locator('input:not([type="checkbox"]):not([type="number"])')
			.first();
		await input.fill("{{bogus_placeholder}}", { timeout: 5_000 });
		await optionsPage.waitForTimeout(400);
		await addCapture(
			captures,
			usedNames,
			"Options - Buttons settings (filename error)",
			buttonsSection,
			index
		);
	} catch (error) {
		log(
			`warning: filename/save-type capture failed (${error instanceof Error ? error.message : String(error)})`
		);
	}
	return captures;
}

/**
 * Hover copy on the options page: the product moves each `title` into `data-yte-tooltip`
 * and shows it as a real DOM tooltip, so the string becomes photographable. One
 * viewport-sized image per string, marked as a fallback - dropped later when the same
 * string already shows as visible text in a section capture. `seenTitles` spans states so
 * a title present at both defaults and all-on is captured once.
 */
export async function captureHoverTooltips(
	page: Page,
	index: MatchIndex,
	seenTitles: Set<string>
): Promise<Capture[]> {
	const captures: Capture[] = [];
	const targets = await page.evaluate(() => {
		const found: string[] = [];
		let order = 0;
		for (const element of document.querySelectorAll<HTMLElement>("[title], [data-yte-tooltip]")) {
			if (element.closest('[class*="monaco"]')) continue;
			const text = (element.getAttribute("data-yte-tooltip") ?? element.title).trim();
			if (!text) continue;
			element.setAttribute("data-yte-hover-idx", String(order++));
			found.push(text);
		}
		return found;
	});
	log(`hover candidates: ${targets.length}`);
	const interesting = [
		...new Set(
			targets.filter((text) =>
				/volume|save type|configure this option|mark as unwatched|watch later|cannot be enabled/i.test(
					text
				)
			)
		)
	];
	if (interesting.length > 0) {
		log(`hover candidates of interest: ${interesting.join(" || ")}`);
	}
	try {
		for (const [i, text] of targets.entries()) {
			if (seenTitles.has(text)) continue;
			if (matchText(index, text).length === 0) {
				log(`hover title unmatched: ${text.slice(0, 80)}`);
				continue;
			}
			const locator = page.locator(`[data-yte-hover-idx="${i}"]`);
			// Center the target first: a row parked at the viewport edge flips its tooltip
			// above, where a static screenshot reads the bubble as the neighbouring row's.
			await locator
				.evaluate((element) => element.scrollIntoView({ block: "center", inline: "nearest" }))
				.catch(() => {});
			await locator.hover({ timeout: 3_000 }).catch(() => {});
			// Disabled controls swallow native mouse events; the synthetic over reaches the
			// same listener a real hover does, and is a no-op when the hover already landed.
			await locator
				.evaluate((element) => {
					const box = element.getBoundingClientRect();
					// Carry the pointer position the real hover would produce: the product
					// anchors the bubble under the cursor, and a bare synthetic event would
					// default to (0, 0).
					element.dispatchEvent(
						new MouseEvent("mouseover", {
							bubbles: true,
							clientX: box.left + box.width / 2,
							clientY: box.top + box.height / 2
						})
					);
				})
				.catch(() => {});
			const tooltip = page.locator("#yte-hover-tooltip");
			let matched = false;
			const deadline = Date.now() + 2_000;
			while (!matched && Date.now() < deadline) {
				const visible = await tooltip.isVisible().catch(() => false);
				const actual = ((await tooltip.textContent().catch(() => null)) ?? "").trim();
				matched = visible && actual === text;
				if (!matched) await page.waitForTimeout(50);
			}
			if (!matched) {
				log(`warning: no tooltip for hover target "${text}"; skipping`);
				continue;
			}
			const capture = await captureViewport(`Hover - ${text}`, page, index, tooltip);
			if (!capture || (capture.tags.length === 0 && capture.unmatched.length === 0)) {
				log(`skipped "Hover - ${text}": nothing matchable in the tooltip`);
				continue;
			}
			captures.push(capture);
			seenTitles.add(text);
			log(
				`"${capture.name}": ${capture.tags.length} tag(s), ${capture.unmatched.length} unmatched text(s)`
			);
		}
	} finally {
		await page.evaluate(() => {
			for (const element of document.querySelectorAll("[data-yte-hover-idx]")) {
				element.removeAttribute("data-yte-hover-idx");
			}
		});
	}
	return captures;
}

/**
 * The strings behind actions rather than static UI: the export/import/reset/clear toasts,
 * the reset confirmation that only exists while its notification does, and the CSS editor's
 * expand/collapse buttons. Runs last of all - reset and clear wipe the config the other
 * passes depend on - and accepts the native confirm the clear button raises.
 */
export async function captureOptionsInteractions(
	page: Page,
	index: MatchIndex
): Promise<Capture[]> {
	await ensureEvalShim(page);
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	// Clear data asks through window.confirm; accepting it is what lets the success toast show.
	const acceptDialogs = (dialog: { accept: () => Promise<void> }) => void dialog.accept();
	page.on("dialog", acceptDialogs);
	// Every flow is isolated: one missing button or absent toast must not take the run down.
	const step = async (name: string, fn: () => Promise<void>) => {
		try {
			await fn();
		} catch (error) {
			log(`warning: ${name} failed (${error instanceof Error ? error.message : String(error)})`);
		}
	};
	try {
		const toast = async (name: string) => {
			const first = page.locator("#notifications .notification").first();
			try {
				await first.waitFor({ state: "visible", timeout: 8_000 });
			} catch {
				log(`warning: no toast appeared for "${name}"`);
				return;
			}
			await addCapture(captures, usedNames, name, page.locator("#notifications"), index);
			// Let it dismiss so the next shot does not stack a stale message.
			await first.waitFor({ state: "hidden", timeout: 15_000 }).catch(() => {});
		};

		// The CSS editor - and with it the expand/collapse buttons - exists only once enabled.
		// Monaco takes its time: the options spec allows it thirty seconds to mount.
		await step("CSS editor", async () => {
			await setCheckbox(page, localeText("settings.sections.customCSS.enable.label"), true);
			const expand = page.getByRole("button", {
				name: localeText("settings.sections.customCSS.extras.expand")
			});
			const shown = await expand
				.waitFor({ state: "visible", timeout: 30_000 })
				.then(() => true)
				.catch(() => false);
			if (!shown) {
				log("warning: CSS editor expand button never appeared");
				return;
			}
			await addCapture(captures, usedNames, "Options - CSS editor expand", expand, index);
			await expand.click();
			const collapse = page.getByRole("button", {
				name: localeText("settings.sections.customCSS.extras.collapse")
			});
			const collapseShown = await collapse
				.waitFor({ state: "visible", timeout: 5_000 })
				.then(() => true)
				.catch(() => false);
			if (collapseShown) {
				await addCapture(captures, usedNames, "Options - CSS editor collapse", collapse, index);
				await collapse.click().catch(() => {});
			}
		});

		// Section shots need the sticky bars hidden again (the footer shots later need them
		// back), so this hide/restore pair is scoped to just these captures.
		await page.addStyleTag({
			content:
				"/* yte-crowdin-hide-stickies */ div.min-h-screen > div.sticky { visibility: hidden !important; }"
		});
		await step("clear watch history", async () => {
			// The native confirm is accepted by the dialog listener; the result is a toast.
			await page.locator("#clearVideoHistory_button").click({ timeout: 5_000 });
			await toast("Options - clear watch history result");
		});
		await step("keyword entry", async () => {
			const section = findSection(page, "Keyword blocklist settings");
			// The list ships empty: the add button comes first and the item input only
			// exists once a row exists (its aria-label is the item string).
			await section.getByRole("button").first().click({ timeout: 5_000 });
			await page.waitForTimeout(400);
			const input = section.locator('input:not([type="checkbox"])').first();
			await input.fill("sample keyword", { timeout: 5_000 });
			await page.waitForTimeout(400);
			await addCapture(
				captures,
				usedNames,
				"Options - Keyword blocklist settings (with item)",
				section,
				index
			);
		});
		await step("channel speed entry", async () => {
			const section = findSection(page, "Playback settings");
			// The KeyValueList add button is w-40 without a listbox popup; the section's
			// selects are w-40 buttons too and would swallow a plain first() click.
			await section
				.locator('button.w-40:not([aria-haspopup="listbox"])')
				.first()
				.click({ timeout: 5_000 });
			await page.waitForTimeout(400);
			await addCapture(
				captures,
				usedNames,
				"Options - Playback settings (channel row)",
				section,
				index
			);
		});
		await restoreStickies(page);

		await step("export", async () => {
			await page.locator("#export_settings_button").click({ timeout: 10_000 });
			await toast("Options - export result");
		});
		await step("valid import", async () => {
			await page.locator("#import_settings_input").setInputFiles("tests/test-settings.json");
			await toast("Options - import result");
		});
		await step("invalid import", async () => {
			await page
				.locator("#import_settings_input")
				.setInputFiles("tests/test-settings-invalid.json");
			await toast("Options - import error");
		});
		await step("broken import", async () => {
			await page.locator("#import_settings_input").setInputFiles("tests/test-settings-broken.json");
			await toast("Options - import error (2)");
		});

		// The conflicts-all file trips every conflict type at once, so one dialog carries the
		// whole importConflict family; cancel discards the import and leaves config untouched.
		await step("conflict import", async () => {
			await page
				.locator("#import_settings_input")
				.setInputFiles("tests/test-settings-conflicts-all.json");
			const dialog = page.locator("div.fixed.inset-0.z-50 > div");
			await dialog.waitFor({ state: "visible", timeout: 8_000 });
			// The card scrolls internally (max-h-80vh); grow the viewport so the span from
			// the title to the buttons fits in one frame instead of hiding Apply/Cancel
			// below the fold.
			const viewport = page.viewportSize() ?? { height: 720, width: 1280 };
			await page.setViewportSize({ height: 1400, width: viewport.width });
			await page.waitForTimeout(400);
			await addCapture(captures, usedNames, "Options - conflict resolution", dialog, index);
			await page.setViewportSize(viewport);
			const cancel = page.getByRole("button", {
				name: localeText("pages.options.notifications.error.importConflict.cancel")
			});
			await cancel.click({ timeout: 5_000 });
			await dialog.waitFor({ state: "hidden", timeout: 5_000 }).catch(() => {});
		});

		// Reset shows its confirmation as a footer button while its notification lives.
		await step("reset confirmation", async () => {
			await page.locator("#reset_button").click({ timeout: 10_000 });
			await page.locator("#confirm_button").waitFor({ state: "visible", timeout: 8_000 });
			await addCapture(
				captures,
				usedNames,
				"Options - reset confirmation",
				page.locator("div.min-h-screen > div.sticky.bottom-0"),
				index
			);
			// The confirm button only exists in this state, and its title is the string the
			// footer shot cannot show (icon-only button); hover it for the bubble shot.
			const confirmBubble = await hoverBubbleCapture(
				page,
				index,
				page.locator("#confirm_button"),
				"confirm button"
			);
			if (confirmBubble) captures.push(confirmBubble);
			else log("warning: confirm button tooltip did not appear");
			await addCapture(
				captures,
				usedNames,
				"Options - reset notice",
				page.locator("#notifications"),
				index
			);
			await page.locator("#confirm_button").click();
			await page
				.locator("#confirm_button")
				.waitFor({ state: "hidden", timeout: 8_000 })
				.catch(() => {});
		});

		await step("clear data", async () => {
			await page.locator("#clear_data_button").click({ timeout: 10_000 });
			await toast("Options - clear data result");
		});
	} finally {
		page.off("dialog", acceptDialogs);
	}
	return captures;
}

/**
 * Screenshots the options page section by section. The `defaults` variant also captures the
 * sticky header (donate CTA expanded, so its copy and payment links exist) and footer, and
 * hides the sticky bars so they stop covering section legends; the `all on` variant runs
 * after {@link enableAllFeatures} and picks up the settings that only render enabled -
 * its own title tooltips, gated children, and live disabled reasons.
 */
export async function captureOptionsPage(
	page: Page,
	index: MatchIndex,
	variant: "all on" | "defaults" = "defaults"
): Promise<Capture[]> {
	await ensureEvalShim(page);
	const prefix = variant === "defaults" ? "Options" : "Options (all on)";
	const root = page.locator("div.min-h-screen");
	await root.waitFor({ state: "visible", timeout: 20_000 });
	await page.waitForSelector("div.overflow-auto fieldset", { timeout: 20_000 });
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	// The page refetches settings on a 75 ms interval; let the first cycles settle so text
	// positions are stable before anything is measured.
	await page.waitForTimeout(1000);

	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	if (variant === "defaults") {
		// The donate CTA collapses to its label by default; expanded, its description and
		// payment links join the header capture.
		const donateButton = page.locator("div.min-h-screen > div.sticky.top-0 button");
		await donateButton.click({ timeout: 3_000 }).catch(() => {});
		await addCapture(
			captures,
			usedNames,
			"Options - Header",
			page.locator("div.min-h-screen > div.sticky.top-0"),
			index
		);
		await addCapture(
			captures,
			usedNames,
			"Options - Footer",
			page.locator("div.min-h-screen > div.sticky.bottom-0"),
			index
		);
		// Sections scroll under the sticky header and footer; hidden (not removed - no reflow),
		// they stop covering section legends and painting their own text into section images.
		// Marked so restoreStickies can undo this before anything needs the bars again.
		await page.addStyleTag({
			content:
				"/* yte-crowdin-hide-stickies */ div.min-h-screen > div.sticky { visibility: hidden !important; }"
		});
	}

	const children = page.locator("div.min-h-screen > div.overflow-auto > *");
	const count = await children.count();
	for (let i = 0; i < count; i++) {
		const child = children.nth(i);
		const legend = await child.evaluate(
			(el) => el.querySelector(":scope > legend")?.textContent?.trim() ?? null
		);
		const text = ((await child.textContent().catch(() => null)) ?? "").replace(/\s+/g, " ").trim();
		if (!legend && !text) continue;
		const base = legend ? `${prefix} - ${legend}` : `${prefix} - ${text.slice(0, 60)}`;
		await addCapture(captures, usedNames, base, child, index);
	}
	return captures;
}

/**
 * One hover shot per feature button, re-placed into the player controls one at a time: the
 * image is the player, the subjects are the button and its tooltip.
 */
export async function capturePlayerButtons(page: Page, index: MatchIndex): Promise<Capture[]> {
	await ensureEvalShim(page);
	const buttons = listFeatureButtons(await loadAllFeatureMetadata());
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	const player = page.locator("#movie_player");
	for (const entry of buttons) {
		try {
			await setFeatureValue(page, entry.placementKey, "player_controls_right");
			const button = page.locator(`#${entry.buttonId}`);
			await ensurePlayerControlsVisible(page, "watch");
			await button.waitFor({ state: "visible", timeout: 8_000 });
			await clearStrayTooltips(page);
			await button.hover();
			const tooltip = page.locator(`#yte-feature-${entry.name}-tooltip`);
			const tooltipShown = await tooltip
				.waitFor({ state: "visible", timeout: 3_000 })
				.then(() => true)
				.catch(() => false);
			const label = tooltipShown ? (await tooltip.textContent())?.trim() || entry.name : entry.name;
			await addCapture(
				captures,
				usedNames,
				`Player button - ${label}`,
				player,
				index,
				tooltipShown ? [button, tooltip] : [button]
			);
			if (!tooltipShown) log(`warning: no tooltip for ${entry.name}; tagged the button only`);
		} catch (error) {
			log(
				`warning: could not capture ${entry.name} (${error instanceof Error ? error.message : String(error)})`
			);
		}
	}
	return captures;
}

/**
 * The playlist page holds the length display (its title attr carries playlistLength.title),
 * the reverse button's on/off toggles, and the row action buttons whose hover/processing/
 * failure texts exist nowhere else. Nothing reaches YouTube: the state clicks are routed
 * through a delayed abort, and the reverse toggle is clicked back off.
 */
export async function capturePlaylistPage(
	page: Page,
	index: MatchIndex,
	seenTitles: Set<string>
): Promise<Capture[]> {
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	try {
		// The uploads-mix fixture has no playlist header for the reverse button and no row
		// actions; the playlistManagementButtons-tagged fixture is a real playlist.
		await navigateToPageType(page, "playlist", ["playlistManagementButtons"]);
		// After the navigation, not before: a new document does not inherit the shim.
		await ensureEvalShim(page);
		const length = page.locator("#yte-playlist-length-ui");
		const hasLength = await length
			.waitFor({ state: "visible", timeout: 15_000 })
			.then(() => true)
			.catch(() => false);
		if (hasLength) {
			await addCapture(captures, usedNames, "Playlist length", length, index);
		} else {
			log("warning: playlist length display never appeared");
		}
		// A custom button (not in listFeatureButtons): own id, own header slot, no placement
		// config to write - it renders on playlist pages whenever the feature is on.
		const reverse = page.locator("#yte-playlist-reverse-button");
		const hasReverse = await reverse
			.waitFor({ state: "visible", timeout: 8_000 })
			.then(() => true)
			.catch(() => false);
		if (hasReverse) {
			const tooltip = page.locator("#yte-feature-playlistReverseButton-tooltip");
			await clearStrayTooltips(page);
			await reverse.hover();
			await tooltip.waitFor({ state: "visible", timeout: 3_000 }).catch(() => {});
			const off = (await tooltip.textContent().catch(() => null))?.trim() ?? "";
			if (off) {
				await addCapture(captures, usedNames, `Playlist - ${off}`, tooltip, index);
			}
			await reverse.click();
			await page.waitForTimeout(600);
			await page.mouse.move(5, 5);
			await clearStrayTooltips(page);
			await reverse.hover();
			const on = (await tooltip.textContent().catch(() => null))?.trim() ?? "";
			if (on && on !== off) {
				await addCapture(captures, usedNames, `Playlist - ${on}`, tooltip, index);
				await reverse.click();
				await page.waitForTimeout(400);
			}
		} else {
			log("warning: playlist reverse button never appeared");
		}

		// Row action buttons (remove/reset) sit in each row's menu; open the first row's menu
		// so their hover titles exist as visible rects, and photograph whatever shows.
		const row = page.locator("ytd-playlist-video-renderer").first();
		const menuButton = row
			.locator('button[aria-label="Action menu"], button[aria-label="More actions"]')
			.first();
		if (await menuButton.isVisible().catch(() => false)) {
			await menuButton.click().catch(() => {});
			await page.waitForTimeout(600);
		}
		await addCapture(captures, usedNames, "Playlist row actions", row, index);
		const popup = page.locator("ytd-menu-popup-view-model, ytd-menu-popup").first();
		if (await popup.isVisible().catch(() => false)) {
			await addCapture(captures, usedNames, "Playlist row menu", popup, index);
		}
		// The menu unmounts when it closes and the flight tests below swap the buttons'
		// titles to their processing text; bubble the resting labels while they last.
		captures.push(...(await captureTitleBubbles(page, index, seenTitles)));
		// The remove-all button lives outside the row menu; its hover title is the selector.
		const removeAll = page
			.locator(
				`button[title="${localeText("pages.content.features.playlistManagementButtons.extras.removeAllWatchedVideo")}"]`
			)
			.first();
		if (await removeAll.isVisible().catch(() => false)) {
			await addCapture(captures, usedNames, "Playlist remove-all", removeAll, index);
		}

		// Delayed error: the request takes long enough to photograph the processing tooltip,
		// and the failure surfaces, with no real playlist or history write reaching YouTube.
		// The processing message is a DOM tooltip (a native title never renders in a
		// screenshot); photograph it while the request is in flight, then poll for the
		// failure text that replaces it in place - both states share one tooltip id.
		const captureFlight = async (label: string) => {
			const tooltip = page.locator("#yte-feature-playlistManagementButtons-tooltip");
			const shown = await tooltip
				.waitFor({ state: "visible", timeout: 5_000 })
				.then(() => true)
				.catch(() => false);
			if (!shown) {
				log(`warning: no tooltip after the playlist ${label} click`);
				return;
			}
			const processingText = (await tooltip.textContent().catch(() => null))?.trim() ?? "";
			if (processingText) {
				await addCapture(captures, usedNames, `Playlist - ${processingText}`, tooltip, index);
			}
			const deadline = Date.now() + 20_000;
			let errorText = "";
			while (Date.now() < deadline) {
				const text = (await tooltip.textContent().catch(() => null))?.trim() ?? "";
				if (text && text !== processingText) {
					errorText = text;
					break;
				}
				await page.waitForTimeout(200);
			}
			if (errorText) {
				await addCapture(captures, usedNames, `Playlist - ${errorText}`, tooltip, index);
			} else {
				log(`warning: no failure text after the playlist ${label} click`);
			}
			await page.mouse.move(5, 5);
			await clearStrayTooltips(page);
		};
		await page.route("**/youtubei/v1/**", async (route) => {
			const url = route.request().url();
			// /browse covers the history fetch the reset button makes before it can throw its
			// local "video not found" error - without the delay that error lands before the
			// processing tooltip can be photographed, and the two states race.
			if (url.includes("history") || url.includes("edit_playlist") || url.includes("/browse")) {
				await new Promise((resolve) => setTimeout(resolve, 2_500));
				// Clean HTTP error, not an abort - see the save flow's blockEdits note.
				await route.fulfill({
					body: JSON.stringify({ error: "blocked by the crowdin capture script" }),
					contentType: "application/json",
					status: 500
				});
			} else {
				await route.continue();
			}
		});
		try {
			const targets = [
				{ locator: page.locator(".yte-remove-button").first(), name: "remove" },
				{ locator: page.locator(".yte-reset-button").first(), name: "reset" },
				{ locator: removeAll, name: "remove all" }
			];
			for (const { locator, name } of targets) {
				if (!(await locator.isVisible().catch(() => false))) {
					log(`warning: playlist ${name} button not visible; skipping its states`);
					continue;
				}
				await clearStrayTooltips(page);
				await locator.click();
				await captureFlight(name);
			}
		} finally {
			await page.unroute("**/youtubei/v1/**").catch(() => {});
		}

		// Natural remove last: only a completed remove adds the remove-all button, and the
		// blocked pass above leaves the row intact for it.
		const removeRowButton = page.locator(".yte-remove-button").first();
		if (await removeRowButton.isVisible().catch(() => false)) {
			await removeRowButton.click();
			// The Innertube client's first boot eats ~15 s; poll until the processing title
			// clears instead of guessing at a fixed delay.
			for (let wait = 0; wait < 40; wait++) {
				const title =
					(await removeRowButton
						.evaluate((el) => (el as HTMLButtonElement).title)
						.catch(() => "")) || "";
				if (!title.includes("Removing")) break;
				await page.waitForTimeout(500);
			}
			// Success removes the row entirely; a failure resets the title to its hover text.
			const titleAfter =
				(await removeRowButton.evaluate((el) => (el as HTMLButtonElement).title).catch(() => "")) ||
				"";
			const stillThere = await removeRowButton.isVisible().catch(() => false);
			log(
				`debug: natural playlist remove - row button visible=${stillThere}, title="${titleAfter}"`
			);
		}
		if (await removeAll.isVisible().catch(() => false)) {
			await addCapture(captures, usedNames, "Playlist remove-all", removeAll, index);
			await page.route("**/youtubei/v1/browse/edit_playlist*", async (route) => {
				await new Promise((resolve) => setTimeout(resolve, 2_500));
				await route.fulfill({
					body: JSON.stringify({ error: "blocked by the crowdin capture script" }),
					contentType: "application/json",
					status: 500
				});
			});
			try {
				await clearStrayTooltips(page);
				await removeAll.click();
				await captureFlight("remove all");
			} finally {
				await page.unroute("**/youtubei/v1/browse/edit_playlist*").catch(() => {});
			}
		} else {
			log("warning: playlist remove all button not visible after a natural remove");
		}
	} catch (error) {
		log(
			`warning: playlist page capture failed (${error instanceof Error ? error.message : String(error)})`
		);
	}
	return captures;
}

/**
 * The popup renders the same settings page with `isPopup` set, which adds the footer's
 * "open in a new tab" button - the only place openTab.title exists.
 */
export async function capturePopupFooter(
	context: BrowserContext,
	origin: string,
	index: MatchIndex
): Promise<Capture[]> {
	const page = await context.newPage();
	try {
		// The screenshots ship dark; the product itself keeps following the OS color scheme.
		await page.emulateMedia({ colorScheme: "dark" });
		await page.goto(`${origin}/src/pages/popup/index.html`, { waitUntil: "domcontentloaded" });
		await ensureEvalShim(page);
		await page.waitForSelector("div.min-h-screen", { timeout: 15_000 });
		await page.evaluate(() => document.fonts.ready.then(() => undefined));
		await page.waitForTimeout(1000);
		const captures: Capture[] = [];
		await addCapture(
			captures,
			new Set<string>(),
			"Popup - Footer",
			page.locator("div.min-h-screen > div.sticky.bottom-0"),
			index
		);
		// The open-in-new-tab button only exists in the popup, and only as an icon; its
		// title needs the product's own bubble to become a photographable string.
		const openTab = await hoverBubbleCapture(
			page,
			index,
			page.locator("#openinnewtab_button"),
			"open-in-new-tab button"
		);
		if (openTab) captures.push(openTab);
		else log("warning: popup open-in-new-tab tooltip did not appear");
		return captures;
	} catch (error) {
		log(
			`warning: could not capture the popup footer (${error instanceof Error ? error.message : String(error)})`
		);
		return [];
	} finally {
		await page.close().catch(() => {});
	}
}

/**
 * The resume prompt only exists on a page that already has history: by the time this runs
 * the earlier passes have watched the video for minutes, so a reload brings the prompt (and
 * its resume/close strings) up. A run with no history yet reports the gap instead.
 */
export async function captureResumePrompt(page: Page, index: MatchIndex): Promise<Capture[]> {
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	try {
		// The default watch fixture is an official-artist video, which videoHistory skips
		// entirely - no listeners attach, so no entry is ever written and no prompt can
		// appear. The videoHistory-tagged fixture is the one the feature's own spec uses;
		// navigating there is also the fresh document that gets a fresh save listener.
		await navigateToPageType(page, "watch", ["videoHistory"]);
		await ensureEvalShim(page);
		const advanced = await page.evaluate(async () => {
			const video = document.querySelector("video");
			if (!video) return false;
			if (video.paused) await video.play().catch(() => {});
			const { currentTime: start } = video;
			// Half a minute: the fixture video can stall on buffering, and the history entry
			// this is polling for needs a second of real progress to be written.
			const deadline = Date.now() + 30_000;
			while (Date.now() < deadline) {
				if (video.currentTime > start + 1.5) return true;
				if (video.paused) await video.play().catch(() => {});
				await new Promise((resolve) => setTimeout(resolve, 200));
			}
			return false;
		});
		if (!advanced) {
			log("warning: the video made no playback progress; the resume prompt cannot appear");
			return captures;
		}
		await page.waitForTimeout(1_500);
		await page.reload({ waitUntil: "domcontentloaded" });
		await page.waitForSelector("html[yte-ready]", { timeout: 30_000 }).catch(() => {});
		// Shim after the ready wait, not before: YouTube can bounce to a fresh document
		// during the wait, and a shim set on the replaced document is worthless.
		await ensureEvalShim(page);
		const prompt = page.locator("#resume-prompt");
		let shown = await prompt
			.waitFor({ state: "visible", timeout: 20_000 })
			.then(() => true)
			.catch(() => false);
		if (!shown) {
			// The history read on load runs over the message bus with a tight budget that can
			// expire while the content script warms up; a second reload reads again with
			// everything already in place.
			log("resume prompt missing after the first reload; retrying once");
			await page.reload({ waitUntil: "domcontentloaded" });
			await page.waitForSelector("html[yte-ready]", { timeout: 30_000 }).catch(() => {});
			await ensureEvalShim(page);
			shown = await prompt
				.waitFor({ state: "visible", timeout: 20_000 })
				.then(() => true)
				.catch(() => false);
		}
		if (!shown) {
			log("warning: resume prompt never appeared (no history entry for this video yet)");
			return captures;
		}
		// One more shim immediately before the scan - another bounce can happen during the
		// twenty-second prompt wait.
		await ensureEvalShim(page);
		await addCapture(captures, usedNames, "Watch resume prompt", prompt, index);
	} catch (error) {
		log(
			`warning: resume prompt capture failed (${error instanceof Error ? error.message : String(error)})`
		);
	}
	return captures;
}

/**
 * Opens each custom select and screenshots its listbox: option labels only render (and only
 * have rects) while the dropdown is open. Disabled selects swallow the click and are skipped
 * with a warning, so run this after {@link enableAllFeatures}.
 */
export async function captureSelectOptions(page: Page, index: MatchIndex): Promise<Capture[]> {
	await ensureEvalShim(page);
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	const toggles = page.locator('button[aria-haspopup="listbox"]');
	const count = await toggles.count();
	for (let i = 0; i < count; i++) {
		const toggle = toggles.nth(i);
		// The listbox is the toggle's immediate sibling; scoping to it keeps a leaked open
		// dropdown from strict-mode ambiguity.
		const listbox = toggle.locator('xpath=following-sibling::div[@role="listbox"][1]');
		try {
			await toggle.click({ timeout: 3_000 });
			await listbox.waitFor({ state: "visible", timeout: 3_000 });
			// The toggle's id is the select's label (Select.tsx sets id={label}).
			let label = (await toggle.evaluate((el) => el.id)) || "";
			if (!label) {
				// No id: fall back to the section legend so the name still reads.
				label = await toggle.evaluate(
					(el) =>
						el.closest("fieldset")?.querySelector(":scope > legend")?.textContent?.trim() ?? ""
				);
			}
			if (label === "Normal" || label === "Fullscreen") {
				// The placement selects all share these two generic ids; name them after
				// their row's button heading so each dropdown reads per button instead of
				// collapsing onto one base name that uniqueName then numbers (2), (3), ...
				const heading = await toggle.evaluate(
					(el) => el.closest("div.mx-2")?.firstElementChild?.textContent?.trim() ?? ""
				);
				if (heading) label = `${heading} - ${label}`;
			}
			if (!label) label = `select ${i + 1}`;
			const baseName = `Options - ${label} choices`;
			await addCapture(captures, usedNames, baseName, listbox, index);
			// A long option list scrolls internally; tail options would be measured out of
			// frame. Capture a second frame at the bottom scroll position.
			const scrolled = await listbox
				.evaluate((element) => {
					if (element.scrollHeight > element.clientHeight + 8) {
						element.scrollTop = element.scrollHeight;
						return true;
					}
					return false;
				})
				.catch(() => false);
			if (scrolled) {
				await page.waitForTimeout(200);
				await addCapture(captures, usedNames, `${baseName} (scrolled)`, listbox, index);
				await listbox
					.evaluate((element) => {
						element.scrollTop = 0;
					})
					.catch(() => {});
			}
			await toggle.click({ timeout: 3_000 });
			await listbox.waitFor({ state: "hidden", timeout: 3_000 });
		} catch (error) {
			log(
				`warning: could not capture select #${i + 1} (${error instanceof Error ? error.message : String(error)})`
			);
			// A failure mid-open leaves the dropdown up; flip it shut before moving on.
			await toggle.click({ timeout: 3_000 }).catch(() => {});
		}
	}
	return captures;
}

/**
 * At max and min speed the button's own title switches to the limit message ("Can't increase
 * further"), so click to the limit and hover for the message that only exists there. A
 * directly-assigned playbackRate gets normalized back by YouTube, so the clicks are what
 * actually reach the bound - and the plain label never qualifying as a result means a run
 * that did not get there reports the gap instead of duplicating the player pass.
 */
export async function captureSpeedLimits(page: Page, index: MatchIndex): Promise<Capture[]> {
	await ensureEvalShim(page);
	const buttons = listFeatureButtons(await loadAllFeatureMetadata()).filter(
		(entry) =>
			entry.name === "increasePlaybackSpeedButton" || entry.name === "decreasePlaybackSpeedButton"
	);
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	for (const entry of buttons) {
		const toMax = entry.name === "increasePlaybackSpeedButton";
		const labelFragment = toMax ? "Increase Speed" : "Decrease Speed";
		try {
			await setFeatureValue(page, entry.placementKey, "player_controls_right");
			const button = page.locator(`#${entry.buttonId}`);
			await ensurePlayerControlsVisible(page, "watch");
			await button.waitFor({ state: "visible", timeout: 8_000 });
			const tooltip = page.locator(`#yte-feature-${entry.name}-tooltip`);
			let atLimit = false;
			// Two attempts: a mid-loop quality switch can reset playbackRate and waste the
			// first sixty clicks (seen as a stall well below the bound).
			for (let attempt = 0; attempt < 2 && !atLimit; attempt++) {
				for (let click = 0; click < 60 && !atLimit; click++) {
					await button.click({ timeout: 3_000 });
					if (click % 5 === 4) {
						await page.mouse.move(5, 5);
						await clearStrayTooltips(page);
						await button.hover();
						const peek = (await tooltip.textContent().catch(() => null))?.trim() ?? "";
						if (peek && !peek.includes(labelFragment)) atLimit = true;
					}
				}
			}
			await page.mouse.move(5, 5);
			await clearStrayTooltips(page);
			await button.hover();
			const shown = await tooltip
				.waitFor({ state: "visible", timeout: 5_000 })
				.then(() => true)
				.catch(() => false);
			const text = shown ? ((await tooltip.textContent())?.trim() ?? "") : "";
			// The decrease button never shows a tooltip, but its data-title is rewritten to the
			// limit message at the bound - and the scanner reads attributes, so the button
			// itself carries the string even with no hover text.
			if (!text || text.includes(labelFragment)) {
				const title = await button
					.evaluate((el) => (el as HTMLButtonElement).dataset.title ?? "")
					.catch(() => "");
				if (title && !title.includes(labelFragment)) {
					await addCapture(captures, usedNames, `Player button - ${title}`, button, index);
					continue;
				}
				// Not at the limit (or the locator is on the wrong element): say exactly what
				// the click loop actually touched so the next pass can correct course.
				const probe = await page
					.evaluate((needle) => {
						const video = document.querySelector<HTMLVideoElement>("video");
						const ids = [...document.querySelectorAll("[id]")]
							.filter((el) => (el.getAttribute("id") ?? "").includes(needle))
							.map((el) => `${el.tagName.toLowerCase()}#${el.getAttribute("id") ?? ""}`);
						return { ids, rate: video?.playbackRate };
					}, entry.name)
					.catch((error) => {
						log(
							`debug: speed probe failed (${error instanceof Error ? error.message : String(error)})`
						);
						return null;
					});
				log(
					`warning: ${entry.name} never reached its speed limit` +
						(probe
							? ` (playbackRate=${probe.rate}; elements: ${probe.ids.join(", ") || "none"})`
							: "")
				);
				continue;
			}
			await addCapture(captures, usedNames, `Player button - ${text}`, tooltip, index);
			await page.evaluate(() => {
				const video = document.querySelector<HTMLVideoElement>("video");
				if (video) video.playbackRate = 1;
			});
		} catch (error) {
			log(
				`warning: could not capture the speed limit for ${entry.name} (${error instanceof Error ? error.message : String(error)})`
			);
		}
	}
	return captures;
}

/**
 * Clicks each player button once and captures the tooltip when its text changed: that is
 * the only place the `toggle.on` strings exist. Runs last (a click can reflow the page -
 * transcript panel, mini player), toggles back what it toggled, and skips buttons whose
 * label did not change, since a non-toggle click only repeats its action.
 */
/**
 * Native title tooltips render outside the page and never reach a screenshot. For surfaces
 * without the options-page hook (playlist rows, the watch actions row, the resume prompt),
 * scroll each titled element into view, drop a replica of the settings bubble beside it,
 * and photograph the viewport. Fallback captures: a real text tag elsewhere wins.
 */
export async function captureTitleBubbles(
	page: Page,
	index: MatchIndex,
	seenTitles: Set<string>
): Promise<Capture[]> {
	await ensureEvalShim(page);
	const captures: Capture[] = [];
	// Every attribute the scanner treats as translated copy: native titles on the watch
	// page, the hook's migrated data-yte-tooltip on options, and the feature buttons'
	// data-title (the Watch Later buttons carry nothing else).
	const targets = await page.evaluate(() => {
		const attrs = ["title", "data-yte-tooltip", "data-title", "placeholder", "aria-label", "alt"];
		const texts: string[] = [];
		let order = 0;
		for (const element of document.querySelectorAll<HTMLElement>(`[${attrs.join("], [")}]`)) {
			if (element.closest('[class*="monaco"]')) continue;
			let text = "";
			for (const attr of attrs) {
				text = (element.getAttribute(attr) ?? "").trim();
				if (text) break;
			}
			if (!text) continue;
			element.setAttribute("data-yte-bubble-idx", String(order++));
			texts.push(text);
		}
		return texts;
	});
	log(`title bubble candidates: ${targets.length}`);
	const interesting = [
		...new Set(
			targets.filter((text) =>
				/volume|save type|configure this option|mark as unwatched|watch later|cannot be enabled/i.test(
					text
				)
			)
		)
	];
	if (interesting.length > 0) {
		log(`title candidates of interest: ${interesting.join(" || ")}`);
	}
	const unmatched = new Set<string>();
	try {
		for (const [i, text] of targets.entries()) {
			if (seenTitles.has(text)) continue;
			if (matchText(index, text).length === 0) {
				unmatched.add(text);
				continue;
			}
			const locator = page.locator(`[data-yte-bubble-idx="${i}"]`);
			await locator
				.evaluate((element) => element.scrollIntoView({ block: "center", inline: "nearest" }))
				.catch(() => {});
			const placed = await locator
				.evaluate((element, label) => {
					const box = element.getBoundingClientRect();
					const bubble = document.createElement("div");
					bubble.id = "yte-crowdin-bubble";
					// Inline styles, not the hook's class stack: those Tailwind utilities only
					// ship with the options/popup CSS, and on watch pages the class-only bubble
					// fell back to static positioning at the document's end - in frame only
					// when the scroll happened to reach it.
					bubble.style.cssText =
						"position:fixed;z-index:2147483646;max-width:min(320px,calc(100vw - 16px));" +
						"border-radius:8px;background:#3c4043;padding:5px 9px;font-size:13px;" +
						"font-weight:500;line-height:15px;color:#eee;white-space:normal;" +
						"word-break:break-word;box-shadow:0 1px 3px rgba(0,0,0,0.45);" +
						"pointer-events:none;visibility:hidden;";
					bubble.textContent = label;
					document.body.appendChild(bubble);
					const bubbleBox = bubble.getBoundingClientRect();
					const gap = 6;
					const pad = 8;
					let { left } = box;
					let top = box.bottom + gap;
					if (top + bubbleBox.height > window.innerHeight - pad) {
						top = box.top - bubbleBox.height - gap;
					}
					left = Math.min(
						Math.max(left, pad),
						Math.max(pad, window.innerWidth - bubbleBox.width - pad)
					);
					top = Math.min(
						Math.max(top, pad),
						Math.max(pad, window.innerHeight - bubbleBox.height - pad)
					);
					bubble.style.left = `${left}px`;
					bubble.style.top = `${top}px`;
					bubble.style.visibility = "visible";
					return true;
				}, text)
				.catch(() => false);
			if (!placed) {
				log(`warning: bubble not placed for "${text.slice(0, 60)}"`);
				continue;
			}
			// The hook's own bubble may linger from an earlier hover; keep it out of frame.
			await page
				.evaluate(() => {
					const hook = document.getElementById("yte-hover-tooltip");
					if (hook) hook.style.visibility = "hidden";
				})
				.catch(() => {});
			const capture = await captureViewport(
				`Hover - ${text}`,
				page,
				index,
				page.locator("#yte-crowdin-bubble").first()
			).catch(() => null);
			if (!capture || (capture.tags.length === 0 && capture.unmatched.length === 0)) {
				// Before cleanup: the bubble's geometry says why the scan came back empty.
				const debug = await page
					.evaluate(() => {
						const bubbles = document.querySelectorAll("#yte-crowdin-bubble");
						const [first] = bubbles;
						const rect = first?.getBoundingClientRect();
						return {
							count: bubbles.length,
							rect: rect
								? `${Math.round(rect.x)},${Math.round(rect.y)} ${Math.round(rect.width)}x${Math.round(rect.height)}`
								: "none",
							text: (first?.textContent ?? "").slice(0, 40),
							viewport: `${window.innerWidth}x${window.innerHeight}`
						};
					})
					.catch(() => ({ debug: "failed" }));
				log(`skipped bubble for "${text}": nothing matchable (${JSON.stringify(debug)})`);
				await page
					.evaluate(() => {
						for (const bubble of document.querySelectorAll("#yte-crowdin-bubble")) {
							bubble.remove();
						}
					})
					.catch(() => {});
				continue;
			}
			await page
				.evaluate(() => {
					for (const bubble of document.querySelectorAll("#yte-crowdin-bubble")) {
						bubble.remove();
					}
				})
				.catch(() => {});
			captures.push(capture);
			seenTitles.add(text);
			log(
				`"${capture.name}": ${capture.tags.length} tag(s), ${capture.unmatched.length} unmatched text(s)`
			);
		}
		if (unmatched.size > 0) {
			log(`title unmatched (${unmatched.size}): ${[...unmatched].slice(0, 5).join(" || ")}`);
		}
	} finally {
		await page
			.evaluate(() => {
				for (const element of document.querySelectorAll("[data-yte-bubble-idx]")) {
					element.removeAttribute("data-yte-bubble-idx");
				}
				for (const bubble of document.querySelectorAll("#yte-crowdin-bubble")) {
					bubble.remove();
				}
			})
			.catch(() => {});
	}
	return captures;
}

export async function captureToggledButtons(page: Page, index: MatchIndex): Promise<Capture[]> {
	await ensureEvalShim(page);
	const buttons = listFeatureButtons(await loadAllFeatureMetadata());
	const captures: Capture[] = [];
	const usedNames = new Set<string>();
	const player = page.locator("#movie_player");
	for (const entry of buttons) {
		try {
			const button = page.locator(`#${entry.buttonId}`);
			await ensurePlayerControlsVisible(page, "watch");
			await button.waitFor({ state: "visible", timeout: 3_000 });
			await clearStrayTooltips(page);
			await button.hover();
			const tooltip = page.locator(`#yte-feature-${entry.name}-tooltip`);
			await tooltip.waitFor({ state: "visible", timeout: 2_000 });
			const textOff = (await tooltip.textContent())?.trim() ?? "";
			await button.click();
			await page.waitForTimeout(700);
			let textOn = (await tooltip.textContent().catch(() => null))?.trim() ?? "";
			if (!textOn) {
				// A click that re-renders the button destroys its tooltip; hover to recreate
				// it from the dataset.title the click left behind.
				await clearStrayTooltips(page);
				await button.hover();
				const shownAgain = await tooltip
					.waitFor({ state: "visible", timeout: 2_000 })
					.then(() => true)
					.catch(() => false);
				if (shownAgain) textOn = (await tooltip.textContent())?.trim() ?? "";
			}
			if (!textOn) {
				log(`warning: no tooltip after clicking ${entry.name}; nothing to tag`);
				continue;
			}
			if (textOn === textOff) continue;
			await addCapture(
				captures,
				usedNames,
				`Player button - ${textOn} (toggled on)`,
				player,
				index,
				[button, tooltip]
			);
			await button.click();
			await page.waitForTimeout(500);
		} catch (error) {
			log(
				`warning: could not toggle ${entry.name} (${error instanceof Error ? error.message : String(error)})`
			);
		}
	}
	return captures;
}

/**
 * Two placement fragments ("below the player controls", "on the left side of the player
 * controls") never occur in a default title, and the empty-menu reason needs every button
 * OUT of the menu - so one pass does both: first button below, second on the left (the
 * fragments), the rest in the right controls (menu empties), then re-shoot the placement
 * section whose titles and disabled reasons pick all of it up. Runs after the menu capture
 * and before the player pass, which re-places everything anyway.
 */
export async function captureVariedPlacements(
	watchPage: Page,
	optionsPage: Page,
	index: MatchIndex,
	seenTitles: Set<string>
): Promise<Capture[]> {
	const buttons = listFeatureButtons(await loadAllFeatureMetadata());
	try {
		for (const [i, entry] of buttons.entries()) {
			const placement =
				i === 0 ? "below_player" : i === 1 ? "player_controls_left" : "player_controls_right";
			await setFeatureValue(watchPage, entry.placementKey, placement);
		}
		// The all-on capture needs remember-volume ON (for the global-volume disabled reason);
		// flipping it off here - after that capture - unlocks the amount row's own title,
		// which the audio re-shot below picks up. The UI blocks this uncheck (the two
		// features gate each other), so it goes through config directly.
		await setOption(watchPage, "rememberVolume.enabled", false).catch((error) =>
			log(
				`warning: could not turn remember-volume off (${error instanceof Error ? error.message : String(error)})`
			)
		);
	} catch (error) {
		log(
			`warning: could not vary placements (${error instanceof Error ? error.message : String(error)})`
		);
		return [];
	}
	await optionsPage.bringToFront();
	await optionsPage.waitForTimeout(1500);
	const captures: Capture[] = [];
	// The placement section carries the fragments; the feature-menu section carries the
	// openType select's empty-menu reason (its disabled state follows the config, not the DOM).
	await addCapture(
		captures,
		new Set<string>(),
		"Options - Button placement settings (varied)",
		optionsPage.locator("fieldset", {
			has: optionsPage.locator("legend", { hasText: "Button placement settings" })
		}),
		index
	);
	await addCapture(
		captures,
		new Set<string>(),
		"Options - Feature menu settings (empty menu)",
		optionsPage.locator("fieldset", {
			has: optionsPage.locator("legend", { hasText: "Feature menu settings" })
		}),
		index
	);
	await addCapture(
		captures,
		new Set<string>(),
		"Options - Audio settings (volume amount)",
		optionsPage.locator("fieldset", {
			has: optionsPage.locator("legend", { hasText: "Audio settings" })
		}),
		index
	);
	// Both transient states are still active here: remember-volume is off (unlocking the
	// global-volume amount row's own title) and the menu is empty (the openType select's
	// "configure at least one button" reason). Bubble them while they exist.
	captures.push(...(await captureTitleBubbles(optionsPage, index, seenTitles)));
	return captures;
}

/**
 * Enables every boolean switch in the configuration (not just button features - selects
 * gated on button-less features like deepDarkCSS or playerQuality stay disabled otherwise),
 * puts every button in the menu, and switches the menu to click-to-open. Runs on a watch
 * page; the options page picks the new state up through its refetch loop.
 */ export async function enableAllFeatures(page: Page): Promise<void> {
	const buttons = listFeatureButtons(await loadAllFeatureMetadata());
	let failures = 0;
	// Both spellings: the feature contract says `enabled`, but core settings toggles
	// (customCSS, globalVolume, ...) are named `enable` and gate their own rows.
	const switches = collectPaths(
		await loadDefaultConfig(),
		(key) => key === "enabled" || key === "enable"
	);
	for (const key of switches) {
		try {
			await setFeatureValue(page, key, true);
		} catch (error) {
			failures++;
			log(
				`warning: could not enable ${key} (${error instanceof Error ? error.message : String(error)})`
			);
		}
	}
	for (const entry of buttons) {
		try {
			await setFeatureValue(page, entry.placementKey, "feature_menu");
		} catch (error) {
			failures++;
			log(
				`warning: could not place ${entry.name} (${error instanceof Error ? error.message : String(error)})`
			);
		}
	}
	if (failures > 0) log(`${failures} config write(s) failed; some strings may be untagged`);
	// Click mode keeps the menu open without depending on hover timing during the screenshot.
	await setOption(page, "featureMenu.openType", "click");
}

/** Undoes the sticky-bar hiding from {@link captureOptionsPage} before a pass needs the bars. */
export async function restoreStickies(page: Page): Promise<void> {
	await page.evaluate(() => {
		for (const style of Array.from(document.querySelectorAll("style"))) {
			if (style.textContent?.includes("yte-crowdin-hide-stickies")) style.remove();
		}
	});
}

async function addCapture(
	captures: Capture[],
	usedNames: Set<string>,
	name: string,
	imageRoot: Locator,
	index: MatchIndex,
	scanRoots?: Locator[]
): Promise<void> {
	const capture = await captureElement(uniqueName(usedNames, name), imageRoot, index, scanRoots);
	if (capture.tags.length === 0 && capture.unmatched.length === 0) {
		// An empty scan on a visible element is a puzzle worth surfacing: log what it was.
		const described = await imageRoot
			.evaluate((el) => {
				const cls = el.getAttribute("class") ?? "";
				return `${el.tagName.toLowerCase()}#${el.id || "?"} ${cls.slice(0, 80)}`;
			})
			.catch(() => "");
		log(`skipped "${capture.name}": nothing visible${described ? `; element: ${described}` : ""}`);
		return;
	}
	captures.push(capture);
	log(
		`"${capture.name}": ${capture.tags.length} tag(s), ${capture.unmatched.length} unmatched text(s)`
	);
}

/**
 * Matches every scanned text against the locale and turns the hits into clamped, deduplicated
 * tag rects in image pixels.
 */
function buildTags(
	index: MatchIndex,
	items: ScanResult["items"],
	origin: Rect,
	dpr: number,
	image: { height: number; width: number }
): { skipped: string[]; tags: Capture["tags"]; unmatched: string[] } {
	const tags: Capture["tags"] = [];
	const unmatched: string[] = [];
	const skipped: string[] = [];
	const seen = new Set<string>();
	for (const item of items) {
		const keys = matchText(index, item.value);
		if (keys.length === 0) {
			const normalized = normalizeText(item.value);
			if (normalized) unmatched.push(normalized);
			continue;
		}
		let x = Math.round((item.rect.x - origin.x) * dpr);
		let y = Math.round((item.rect.y - origin.y) * dpr);
		let width = Math.round(item.rect.width * dpr);
		let height = Math.round(item.rect.height * dpr);
		// Fully outside the frame: clamping would pin a phantom tag to the edge (the
		// scrolled-out item case); only partially visible items are clamped into frame.
		if (x + width < 0 || x > image.width || y + height < 0 || y > image.height) {
			skipped.push(normalizeText(item.value));
			continue;
		}
		x = Math.max(0, Math.min(x, Math.max(0, image.width - 4)));
		y = Math.max(0, Math.min(y, Math.max(0, image.height - 4)));
		width = Math.max(4, Math.min(width, image.width - x));
		height = Math.max(4, Math.min(height, image.height - y));
		for (const key of keys) {
			const rect = { height, width, x, y };
			const fingerprint = `${key}:${x},${y},${width},${height}`;
			if (seen.has(fingerprint)) continue;
			seen.add(fingerprint);
			tags.push({ key, kind: item.kind, rect });
		}
	}
	return { skipped, tags, unmatched };
}

/**
 * Screenshots `imageRoot` and tags the text inside `scanRoots` (the image root itself when
 * omitted), e.g. the player as the image but only the button and its tooltip as subjects.
 */
async function captureElement(
	name: string,
	imageRoot: Locator,
	index: MatchIndex,
	scanRoots?: Locator[]
): Promise<Capture> {
	// Bubbles left over from the hover pass or an aborted bubble run must not photobomb an
	// element shot; the hook re-shows its own on the next hover.
	await imageRoot
		.evaluate(() => {
			for (const id of ["yte-hover-tooltip", "yte-crowdin-bubble"]) {
				const bubble = document.getElementById(id);
				if (bubble) bubble.style.visibility = "hidden";
			}
		})
		.catch(() => {});
	// Measure only a still box: a toast caught mid-enter reports the wrong height, and the
	// tags built from it point at empty pixels in the finished screenshot.
	await waitForStableBox(imageRoot);
	const originScan = await imageRoot.evaluate(scanRootInPage);
	const itemScans = scanRoots
		? await Promise.all(scanRoots.map((root) => root.evaluate(scanRootInPage)))
		: [originScan];
	// Bounded: element screenshots default to no timeout, and our tooltips carry YouTube's
	// .ytp-tooltip classes, whose box animation can keep the stability wait spinning forever.
	// Animations are frozen for the capture so a moving box cannot blur the shot either.
	const png = await imageRoot.screenshot({ animations: "disabled", timeout: 15_000 });
	const image = pngSize(png);
	warnSizeMismatch(name, image, originScan.root);
	const items = itemScans.flatMap((scan) => scan.items);
	const { skipped, tags, unmatched } = buildTags(
		index,
		items,
		originScan.root,
		originScan.dpr,
		image
	);
	if (skipped.length > 0) {
		log(
			`"${name}": skipped ${skipped.length} out-of-frame text(s): ${skipped.slice(0, 3).join(" | ")}`
		);
	}
	return { name, png, tags, unmatched };
}

/**
 * A viewport screenshot tagged from one element's own scan: hover tooltips are fixed to
 * the viewport, so the tag origin is its corner and the whole page stays as context.
 */
async function captureViewport(
	name: string,
	page: Page,
	index: MatchIndex,
	subject: Locator
): Promise<Capture | null> {
	const png = await page.screenshot({ animations: "disabled" });
	const image = pngSize(png);
	const scan = await subject.evaluate(scanRootInPage).catch(() => null);
	if (!scan || scan.items.length === 0) return null;
	const { tags, unmatched } = buildTags(
		index,
		scan.items,
		{ height: 0, width: 0, x: 0, y: 0 },
		scan.dpr,
		image
	);
	return { fallback: true, name, png, tags, unmatched };
}

/**
 * A tooltip whose hover ended without a mouseleave (a replaced button, a pointer that
 * jumped) lingers as a sibling in the player and would photobomb later captures.
 */
async function clearStrayTooltips(page: Page): Promise<void> {
	await page.evaluate(() => {
		for (const tooltip of document.querySelectorAll('[id^="yte-feature-"][id$="-tooltip"]')) {
			tooltip.remove();
		}
	});
}

/**
 * tsx compiles named functions with esbuild's keepNames, which wraps them in a `__name`
 * helper that only exists in Node. Playwright serializes the compiled source into the page,
 * so the helper has to be defined there first (as a string evaluate: an inline arrow is not
 * wrapped, but this way the shim cannot trip over its own helper). No cache: every
 * navigation or reload replaces the document, and a page that said it was shimmed once is
 * not shimmed in the next one.
 */
async function ensureEvalShim(page: Page): Promise<void> {
	await page.evaluate("globalThis.__name ??= (fn) => fn");
}

/** The settings fieldset whose legend contains `text`. */
function findSection(page: Page, text: string): Locator {
	return page.locator("fieldset", { has: page.locator("legend", { hasText: text }) });
}

/** Hovers a control, waits out the product's own bubble, and photographs the viewport. */
async function hoverBubbleCapture(
	page: Page,
	index: MatchIndex,
	locator: Locator,
	label: string
): Promise<Capture | null> {
	if (!(await locator.isVisible().catch(() => false))) return null;
	await locator.scrollIntoViewIfNeeded().catch(() => {});
	await locator.hover({ timeout: 3_000 }).catch(() => {});
	// An overlay can swallow the real hover (and disabled controls drop it); the synthetic
	// over with the element's own coordinates reaches the same listener regardless.
	await locator
		.evaluate((element) => {
			const box = element.getBoundingClientRect();
			element.dispatchEvent(
				new MouseEvent("mouseover", {
					bubbles: true,
					clientX: box.left + box.width / 2,
					clientY: box.top + box.height / 2
				})
			);
		})
		.catch(() => {});
	const bubble = page.locator("#yte-hover-tooltip");
	const deadline = Date.now() + 2_000;
	let matched = false;
	while (!matched && Date.now() < deadline) {
		const visible = await bubble.isVisible().catch(() => false);
		const text = ((await bubble.textContent().catch(() => null)) ?? "").trim();
		matched = visible && text.length > 0;
		if (!matched) await page.waitForTimeout(100);
	}
	if (!matched) {
		const visible = await bubble.isVisible().catch(() => false);
		const text = ((await bubble.textContent().catch(() => null)) ?? "").trim();
		log(
			`warning: hover bubble for "${label}" did not appear (visible=${visible}, text=${JSON.stringify(text.slice(0, 40))})`
		);
		return null;
	}
	const text = ((await bubble.textContent().catch(() => null)) ?? "").trim();
	const capture = await captureViewport(`Hover - ${text}`, page, index, bubble);
	await page.mouse.move(5, 5);
	await page.evaluate(() => document.getElementById("yte-hover-tooltip")?.remove()).catch(() => {});
	if (!capture || (capture.tags.length === 0 && capture.unmatched.length === 0)) return null;
	return capture;
}

function pngSize(png: Buffer): { height: number; width: number } {
	// PNG signature (8) + IHDR length (4) + "IHDR" (4), then width/height big-endian.
	return { height: png.readUInt32BE(20), width: png.readUInt32BE(16) };
}

function uniqueName(used: Set<string>, base: string): string {
	let name = base;
	let suffix = 2;
	while (used.has(name)) name = `${base} (${suffix++})`;
	used.add(name);
	return name;
}

/** Waits until the element's bounding box holds still, so measurement and screenshot agree. */
async function waitForStableBox(locator: Locator): Promise<void> {
	let previous = "";
	for (let attempt = 0; attempt < 10; attempt++) {
		const box = await locator.boundingBox().catch(() => null);
		const signature = box ? `${box.x},${box.y},${box.width},${box.height}` : "";
		if (box && signature === previous) return;
		previous = signature;
		await locator.page().waitForTimeout(100);
	}
}

function warnSizeMismatch(name: string, image: { height: number; width: number }, expected: Rect) {
	const expectedWidth = Math.round(expected.width);
	const expectedHeight = Math.round(expected.height);
	if (Math.abs(image.width - expectedWidth) > 4 || Math.abs(image.height - expectedHeight) > 4) {
		log(
			`warning: "${name}" image is ${image.width}x${image.height}, element measured ` +
				`${expectedWidth}x${expectedHeight}; tag positions may be off`
		);
	}
}
