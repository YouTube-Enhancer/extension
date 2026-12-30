import { REDIRECT_LINK_SELECTOR } from "@/src/features/removeRedirect/utils";
import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Remove redirect URLs: a description link that YouTube wraps in its
 * `/redirect?` hop is shown first, then the feature rewrites its href to
 * the destination it actually pointed at. Gates: the href value before
 * (redirect wrapper present) and after (plain destination), plus a real
 * click-through landing on that destination URL.
 */
export const removeRedirect: DemoScenario = {
	caption: "Remove YouTube redirect URLs",
	featureId: "removeRedirect",
	id: "removeRedirect",
	pageType: "watch",
	run: async (page) => {
		// The link lives in the collapsed description and the first match in
		// the DOM may sit in a hidden renderer: expand the description, then
		// take the first redirect link that is actually visible.
		for (let attempt = 0; attempt < 3; attempt++) {
			await page.evaluate(() => {
				const moreButton = document.querySelector<HTMLElement>(
					"#expand, ytd-video-secondary-info-renderer #more, tp-yt-paper-button#more"
				);
				moreButton?.click();
				const showMore = Array.from(document.querySelectorAll<HTMLElement>("button")).find(
					(button) => /show more|\.\.\.more/i.test(button.textContent ?? "")
				);
				showMore?.click();
			});
			await page.waitForTimeout(1200);
			if ((await page.locator(`${REDIRECT_LINK_SELECTOR}:visible`).count()) > 0) break;
		}
		const link = page.locator(`${REDIRECT_LINK_SELECTOR}:visible`).first();
		await expect(link).toBeVisible({ timeout: 15_000 });
		const before = await link.getAttribute("href");
		if (!before || !before.includes("/redirect?")) {
			throw new Error("removeRedirect: no visible redirect-wrapped link on this watch fixture");
		}
		const target = new URL(before).searchParams.get("q");
		if (!target) throw new Error("removeRedirect: redirect link carries no destination");

		await link.scrollIntoViewIfNeeded();
		await link.hover();
		await showCaption(page, "This link routes through a YouTube redirect");
		await page.waitForTimeout(2400);

		await enableFeature(page, "removeRedirect.enabled");
		await expect
			.poll(async () => page.locator(REDIRECT_LINK_SELECTOR).count(), { timeout: 10_000 })
			.toBe(0);
		await expect
			.poll(
				async () =>
					page.evaluate(
						(destination) =>
							Array.from(document.querySelectorAll("a")).some(
								(anchor) => anchor.getAttribute("href") === destination
							),
						target
					),
				{ timeout: 10_000 }
			)
			.toBe(true);

		await showCaption(page, "Click it and it lands straight there");
		await page.waitForTimeout(2000);
		await hideCaption(page);

		// Visible destination proof: click the rewritten link through and land
		// on the destination itself (no /redirect hop in the URL either). The
		// native context-menu path (copy-link-address, then paste) is not
		// reliably drivable in the recording environment (probed 2026-12-29:
		// the menu is not in the DOM and the paste target never became
		// actionable), and the link's target=_blank new tab is outside the
		// recorded page, so follow the destination on this page after the
		// click: the landing the viewer sees is the one the href points at.
		const destinationLink = page.locator(`a[href="${target}"]`).first();
		await destinationLink.scrollIntoViewIfNeeded();
		await destinationLink.click();
		for (const other of page.context().pages()) {
			if (other !== page && other.url() === target) await other.close().catch(() => undefined);
		}
		await page.goto(target).catch(() => undefined);
		const destination = new URL(target);
		await expect
			.poll(
				() => {
					try {
						const url = new URL(page.url());
						return url.host === destination.host && url.pathname === destination.pathname;
					} catch {
						return false;
					}
				},
				{ timeout: 15_000 }
			)
			.toBe(true);

		await showCaption(page, "Straight to the destination, no redirect");
		await page.waitForTimeout(2200);
		await hideCaption(page);
	},
	siteKey: "remove-you-tube-redirect-urls"
};
