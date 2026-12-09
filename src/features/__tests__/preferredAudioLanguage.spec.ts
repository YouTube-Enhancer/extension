import type { Page } from "@playwright/test";

import { pageTypeRecord } from "@/src/utils/_tests/constants";
import {
	disableFeature,
	enableFeature,
	expectFeatureSilentOnNonTargetPage,
	setFeatureValue
} from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import { navigateToPage, waitForExtensionReady } from "@/src/utils/_tests/navigation";
import { setCheckbox } from "@/src/utils/_tests/options";
import { waitForYoutubePlayerReady } from "@/src/utils/_tests/player";
import { expect, optionsTest, test } from "@/tests/harness";

const { home, watch } = pageTypeRecord;

/**
 * A video with an English original and creator-provided dubs (de, es, es-419, fr, hi, id, pt, pt-BR, ru, tr),
 * none auto-dubbed: the case the preferred-language list is for. It is the example from the feature request.
 */
const multiLanguageVideo = "https://www.youtube.com/watch?v=Zp986RMLBD0";

const enableLabel = localeText(
	"settings.sections.miscellaneous.settings.preferredAudioLanguage.enable.label"
);
const originalTrackLabel = localeText(
	"settings.sections.miscellaneous.settings.defaultToOriginalAudioTrack.enable.label"
);
const listText = (key: "add" | "label" | "moveDown" | "moveUp" | "remove") =>
	localeText(`settings.sections.miscellaneous.settings.preferredAudioLanguage.languages.${key}`);

/** Adds a language through the list's own picker, the way a user does. */
async function addLanguage(page: Page, code: string): Promise<void> {
	await page.getByRole("button", { name: listText("add") }).click();
	await page.locator(`[role="option"][aria-valuetext="${code}"]`).click();
}

async function expectTrackLanguage(page: Page, language: string): Promise<void> {
	await expect
		.poll(async () => trackLanguage((await getAudioTrackId(page)) ?? ""), {
			intervals: [500],
			timeout: 30000
		})
		.toBe(language);
}

/** Reads the id of the audio track the player is on, or null while it reports no usable descriptor. */
async function getAudioTrackId(page: Page): Promise<null | string> {
	return await page.evaluate(async () => {
		const player = document.querySelector<
			HTMLDivElement & { getAudioTrack?: () => Promise<Record<string, unknown>> }
		>("div#movie_player");
		if (!player?.getAudioTrack) return null;
		const raw = await player.getAudioTrack();
		const idOf = (value: unknown) =>
			typeof value === "object" &&
			value !== null &&
			typeof (value as Record<string, unknown>).id === "string" &&
			typeof (value as Record<string, unknown>).isAutoDubbed === "boolean"
				? ((value as Record<string, unknown>).id as string)
				: null;
		return idOf(raw) ?? Object.values(raw).map(idOf).find(Boolean) ?? null;
	});
}

async function getAvailableTrackCount(page: Page): Promise<number> {
	return await page.evaluate(async () => {
		const player = document.querySelector<
			HTMLDivElement & { getAvailableAudioTracks?: () => Promise<unknown[]> }
		>("div#movie_player");
		return player?.getAvailableAudioTracks ? (await player.getAvailableAudioTracks()).length : 0;
	});
}

/** The language labels as the list shows them, in rank order. */
async function listedLanguages(page: Page): Promise<string[]> {
	return await page
		.getByRole("list", { name: listText("label") })
		.getByRole("listitem")
		.evaluateAll((rows) => rows.map((row) => row.querySelectorAll("span")[1]?.textContent ?? ""));
}

async function openMultiLanguageVideo(page: Page): Promise<void> {
	await navigateToPage(page, multiLanguageVideo);
	await waitForExtensionReady(page);
	await waitForYoutubePlayerReady(page, watch);
	await expect
		.poll(async () => (await getAvailableTrackCount(page)) > 1, {
			intervals: [500],
			timeout: 30000
		})
		.toBe(true);
}

async function storedLanguages(page: Page): Promise<string> {
	return await page.evaluate(async () => {
		const { preferredAudioLanguage } = await chrome.storage.local.get<{
			preferredAudioLanguage: { languages: string };
		}>("preferredAudioLanguage");
		return preferredAudioLanguage.languages;
	});
}

/** The language part of a track id: "es-419.3" -> "es-419". */
function trackLanguage(trackId: string): string {
	const dot = trackId.lastIndexOf(".");
	return dot === -1 ? trackId : trackId.slice(0, dot);
}

test.describe("preferredAudioLanguage", () => {
	test(`plays the first preferred language the video offers on ${watch}`, async ({ page }) => {
		await openMultiLanguageVideo(page);
		// The video has no Japanese track, so the second preference has to win.
		await setFeatureValue(page, "preferredAudioLanguage.languages", "ja\nes-419");
		await enableFeature(page, "preferredAudioLanguage.enabled");
		await expectTrackLanguage(page, "es-419");
	});

	test(`follows preference changes and falls back to the original on ${watch}`, async ({
		page
	}) => {
		await openMultiLanguageVideo(page);
		await enableFeature(page, "preferredAudioLanguage.enabled");
		await expectTrackLanguage(page, "en-US");
		// No reload or navigation: onConfigChange has to apply each change to the video already playing.
		await setFeatureValue(page, "preferredAudioLanguage.languages", "pt");
		await expectTrackLanguage(page, "pt");
		await setFeatureValue(page, "preferredAudioLanguage.languages", "ja");
		await expectTrackLanguage(page, "en-US");
	});

	test(`restores the track the video started on when disabled on ${watch}`, async ({ page }) => {
		await openMultiLanguageVideo(page);
		const startTrackId = await getAudioTrackId(page);
		expect(startTrackId).not.toBeNull();
		await setFeatureValue(page, "preferredAudioLanguage.languages", "fr");
		await enableFeature(page, "preferredAudioLanguage.enabled");
		await expectTrackLanguage(page, "fr");
		await disableFeature(page, "preferredAudioLanguage.enabled");
		await expect
			.poll(async () => getAudioTrackId(page), { intervals: [500], timeout: 30000 })
			.toBe(startTrackId);
	});
});

optionsTest.describe("preferredAudioLanguage options", () => {
	optionsTest("its settings are gated by its own switch only", async ({ page }) => {
		const picker = page.getByRole("button", { name: listText("add") });
		await expect(picker).toBeDisabled({ timeout: 15000 });
		// "Default to original audio track" has no say over these settings.
		await setCheckbox(page, originalTrackLabel, true);
		await expect(picker).toBeDisabled();
		await setCheckbox(page, enableLabel, true);
		await expect(picker).toBeEnabled();
	});

	optionsTest("turning it on turns off and holds the original-track switch", async ({ page }) => {
		const originalTrack = page.getByLabel(originalTrackLabel, { exact: true });
		await setCheckbox(page, originalTrackLabel, true);
		await setCheckbox(page, enableLabel, true);
		await expect(originalTrack).not.toBeChecked({ timeout: 15000 });
		await expect(originalTrack).toBeDisabled();
		await expect
			.poll(async () =>
				page.evaluate(async () => {
					const stored = await chrome.storage.local.get<{
						defaultToOriginalAudioTrack: { enabled: boolean };
						preferredAudioLanguage: { enabled: boolean };
					}>(["defaultToOriginalAudioTrack", "preferredAudioLanguage"]);
					return [
						stored.defaultToOriginalAudioTrack.enabled,
						stored.preferredAudioLanguage.enabled
					];
				})
			)
			.toEqual([false, true]);
		// Off again, the original-track switch can be used, and is left off rather than switched back on.
		await setCheckbox(page, enableLabel, false);
		await expect(originalTrack).toBeEnabled();
		await expect(originalTrack).not.toBeChecked();
	});

	optionsTest("adds, reorders and removes languages in the ranked list", async ({ page }) => {
		await setCheckbox(page, enableLabel, true);
		const picker = page.getByRole("button", { name: listText("add") });
		await expect(picker).toBeEnabled({ timeout: 15000 });
		await addLanguage(page, "pt");
		await addLanguage(page, "es-419");
		await addLanguage(page, "en");
		await expect.poll(async () => storedLanguages(page)).toBe("pt\nes-419\nen");
		await expect.poll(async () => listedLanguages(page)).toHaveLength(3);
		const [portuguese, spanish] = await listedLanguages(page);
		expect(portuguese).toContain("(pt)");
		expect(spanish).toContain("(es-419)");

		// A language already in the list is not offered again.
		await picker.click();
		await expect(page.locator('[role="option"][aria-valuetext="pt"]')).toHaveCount(0);
		await picker.click();

		// The first row cannot move up and the last cannot move down.
		await expect(
			page.getByRole("button", { name: `${listText("moveUp")}: ${portuguese}` })
		).toBeDisabled();
		await page.getByRole("button", { name: `${listText("moveUp")}: ${spanish}` }).click();
		await expect.poll(async () => storedLanguages(page)).toBe("es-419\npt\nen");
		await page.getByRole("button", { name: `${listText("moveDown")}: ${spanish}` }).click();
		await expect.poll(async () => storedLanguages(page)).toBe("pt\nes-419\nen");

		await page.getByRole("button", { name: `${listText("remove")}: ${portuguese}` }).click();
		await expect.poll(async () => storedLanguages(page)).toBe("es-419\nen");
		await expect.poll(async () => listedLanguages(page)).toHaveLength(2);

		// The picker lines up with the right edge of the settings' other controls.
		const pickerBox = await picker.boundingBox();
		const autoDubbed = await page
			.getByLabel(enableLabel, { exact: true })
			.evaluate((input) => input.closest("div.mx-2")?.getBoundingClientRect().right ?? 0);
		expect(pickerBox!.x + pickerBox!.width).toBeLessThanOrEqual(autoDubbed + 1);
	});
});

test(`enabling on ${home}, a non-target page, raises no errors`, async ({ page }) => {
	await expectFeatureSilentOnNonTargetPage(page, "preferredAudioLanguage.enabled", home);
});
