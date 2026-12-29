import type { Page } from "@playwright/test";

import type { YoutubePlayerQualityLevel } from "@/src/features/playerQuality/types";

import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { freezeAndGetTime, readQualityFormats } from "@/src/utils/_tests/player";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";
import { stagedUrl } from "./feedScanHelpers";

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
 * paying accounts: the infra stages a video carrying one when the
 * account offers it (declared `premiumFormat` capability) and otherwise
 * reports the clip BLOCKED by name.
 */
export const preferPremiumBitrate: DemoScenario = {
	capabilities: ["premiumFormat"],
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
	siteKey: "prefer-premium-enhanced-bitrate"
};
