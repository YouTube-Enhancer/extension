import type { Page } from "@playwright/test";

import type { YoutubePlayerQualityLevel } from "@/src/features/playerQuality/types";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { freezeAndGetTime } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { stagedUrl } from "./feedScanHelpers";

type QualityFormat = { formatId: number; isPremium: boolean; quality: string };

async function readQualityFormats(page: Page): Promise<null | QualityFormat[]> {
	return page.evaluate(() => {
		const player = document.querySelector("div#movie_player") as null | {
			getAvailableQualityData?: () =>
				| undefined
				| { formatId?: number; paygatedQualityDetails?: unknown; quality: string }[];
		};
		if (!player?.getAvailableQualityData) return null;
		return (player.getAvailableQualityData() ?? []).map(
			({ formatId, paygatedQualityDetails, quality }) => ({
				formatId: formatId ?? -1,
				isPremium: !!paygatedQualityDetails,
				quality
			})
		);
	});
}

async function readSelectedFormat(page: Page): Promise<null | number> {
	return page.evaluate(() => {
		const player = document.querySelector("div#movie_player") as null | {
			getVideoStats?: () => undefined | { fmt?: number };
		};
		return player?.getVideoStats?.()?.fmt ?? null;
	});
}

/**
 * Prefer Premium enhanced bitrate: at a quality level that ships both a
 * plain and a premium (paygated) format, enabling the preference makes
 * the player report the premium format. Premium formats only exist for
 * paying accounts, so this is an auth-profile demo recorded locally
 * with a Premium profile; it fails by name on any other account.
 */
export const preferPremiumBitrate: DemoScenario = {
	caption: "Prefer Premium enhanced bitrate",
	featureId: "playerQuality",
	id: "preferPremiumBitrate",
	pageType: "watch",
	requiresAuth: true,
	run: async (page) => {
		const staged = stagedUrl.get("preferPremiumBitrate");
		if (staged !== undefined) {
			await page.goto(staged, { timeout: 60_000, waitUntil: "domcontentloaded" });
			await page.waitForTimeout(3000);
		}
		await freezeAndGetTime(page, "watch");
		const formats = await readQualityFormats(page);
		const premium = formats?.find(({ isPremium }) => isPremium);
		if (!premium || premium.formatId < 0) {
			throw new Error(
				"preferPremiumBitrate: no premium format on this account (needs a Premium profile)"
			);
		}
		if (!formats?.some(({ isPremium, quality }) => quality === premium.quality && !isPremium)) {
			throw new Error(
				"preferPremiumBitrate: the premium level has no plain counterpart to prefer it over"
			);
		}

		await showCaption(page, "This level also ships as a Premium format");
		await page.waitForTimeout(2200);

		await setOption(page, "playerQuality.quality", premium.quality as YoutubePlayerQualityLevel);
		await setOption(page, "playerQuality.preferPremium", true);
		await enableFeature(page, "playerQuality.enabled");
		await showCaption(page, "The Premium format is picked");

		await expect.poll(() => readSelectedFormat(page), { timeout: 20_000 }).toBe(premium.formatId);

		await page.waitForTimeout(2600);
		await hideCaption(page);
	},
	setup: async (page) => {
		// Premium formats are per-video: walk the fixture plus related videos
		// (outside the clip) until one carries a paygated format, and stage
		// that exact video for the clip.
		await navigateToPageType(page, "watch");
		for (let attempt = 0; attempt < 8; attempt++) {
			await page.waitForTimeout(3000);
			const formats = await readQualityFormats(page);
			if (formats?.some(({ formatId, isPremium }) => isPremium && formatId >= 0)) {
				stagedUrl.set("preferPremiumBitrate", page.url());
				return;
			}
			const related = page.locator("#related a#video-title, #related ytd-compact-video-renderer a");
			if ((await related.count()) === 0) break;
			const next = (await related.count()) > attempt ? related.nth(attempt) : related.first();
			await next.evaluate((el) => (el as HTMLAnchorElement).click()).catch(() => undefined);
			await page.waitForTimeout(3000);
		}
		throw new Error(
			"preferPremiumBitrate setup: no premium format on the fixture or 7 related videos (needs a Premium profile)"
		);
	},
	siteKey: "prefer-premium-enhanced-bitrate"
};
