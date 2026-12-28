import type { Page } from "@playwright/test";

import { expectToStay } from "@/src/utils/_tests/assertions";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

type AudioTrackInfo = { id: string; isAutoDubbed: boolean; isDefault: boolean; name: string };
type AutoDubbedTarget = { language: string; trackId: string };

/**
 * Closes the settings menu if it is still open from an earlier beat. The gear button toggles, so
 * reopening without this step can shut the menu and leave the final caption claiming a menu that
 * is not on screen.
 */
async function closeSettingsMenu(page: Page): Promise<void> {
	const menu = page.locator(".ytp-settings-menu:not(#yte-feature-menu)");
	if (
		(await menu.count()) === 0 ||
		!(await menu
			.first()
			.isVisible()
			.catch(() => false))
	)
		return;
	await page.keyboard.press("Escape");
	await expect(menu.first())
		.toBeHidden({ timeout: 5_000 })
		.catch(() => undefined);
}

/**
 * Finds an auto-dubbed track the allowAutoDubbed flag can actually select: its language has
 * no non-auto-dubbed competitor, because findPreferredTrack ranks a same-language original
 * ahead of an auto-dub even when the flag is on. Null when the video offers none.
 */
async function discoverAutoDubbedTarget(page: Page): Promise<AutoDubbedTarget | null> {
	const tracks = (await listAudioTracks(page)).filter(
		(track) => track.name !== "Default" && track.id !== "und"
	);
	const target = tracks.find(
		(track) =>
			track.isAutoDubbed &&
			!tracks.some(
				(other) => !other.isAutoDubbed && trackLanguage(other.id) === trackLanguage(track.id)
			)
	);
	return target ? { language: trackLanguage(target.id), trackId: target.id } : null;
}

/** Reads the player's current audio track (div#movie_player.getAudioTrack, the spec's probe). */
async function getAudioTrack(page: Page): Promise<AudioTrackInfo | null> {
	return page.evaluate(async () => {
		// tsx keepNames shim (audioOriginal.ts precedent).
		(window as unknown as { __name?: (fn: unknown) => unknown }).__name ??= (fn) => fn;
		const player = document.querySelector<
			HTMLDivElement & {
				getAudioTrack?: () => Promise<Record<string, unknown>> | Record<string, unknown>;
			}
		>("div#movie_player");
		if (!player?.getAudioTrack) return null;
		const parseTrack = (value: unknown): AudioTrackInfo | null => {
			if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
			const track = value as Record<string, unknown>;
			if (
				typeof track.name === "string" &&
				typeof track.isDefault === "boolean" &&
				typeof track.isAutoDubbed === "boolean" &&
				typeof track.id === "string"
			) {
				return {
					id: track.id,
					isAutoDubbed: track.isAutoDubbed,
					isDefault: track.isDefault,
					name: track.name
				};
			}
			return null;
		};
		const raw: unknown = await player.getAudioTrack();
		if (!raw || typeof raw !== "object") return null;
		return parseTrack(raw) ?? Object.values(raw).map(parseTrack).find(Boolean) ?? null;
	});
}

async function getCurrentTrackId(page: Page): Promise<null | string> {
	return (await getAudioTrack(page))?.id ?? null;
}

/**
 * Reads every audio track the player offers, the way the spec parses them
 * (including the nested-descriptor unwrap): the discovery probe for the
 * allowAutoDubbed clip, whose target language is only known at runtime.
 */
async function listAudioTracks(page: Page): Promise<AudioTrackInfo[]> {
	return page.evaluate(async () => {
		// tsx keepNames shim (audioOriginal.ts precedent).
		(window as unknown as { __name?: (fn: unknown) => unknown }).__name ??= (fn) => fn;
		const player = document.querySelector<
			HTMLDivElement & {
				getAvailableAudioTracks?: () =>
					| Promise<Record<string, unknown>[]>
					| Record<string, unknown>[];
			}
		>("div#movie_player");
		if (!player?.getAvailableAudioTracks) return [];
		const parseTrack = (value: unknown): AudioTrackInfo | null => {
			if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
			const track = value as Record<string, unknown>;
			if (
				typeof track.name === "string" &&
				typeof track.isDefault === "boolean" &&
				typeof track.isAutoDubbed === "boolean" &&
				typeof track.id === "string"
			) {
				return {
					id: track.id,
					isAutoDubbed: track.isAutoDubbed,
					isDefault: track.isDefault,
					name: track.name
				};
			}
			return null;
		};
		const tracks = await player.getAvailableAudioTracks();
		return tracks
			.map((raw) => parseTrack(raw) ?? Object.values(raw).map(parseTrack).find(Boolean) ?? null)
			.filter((track): track is AudioTrackInfo => track !== null);
	});
}

/** Parks the pointer on the control bar (bottom) or up (top), the audioOriginal beats. */
async function movePointer(page: Page, toTop: boolean): Promise<void> {
	const box = await page.locator("#movie_player").boundingBox();
	if (!box) return;
	await page.mouse.move(box.x + box.width / 2, toTop ? box.y + 60 : box.y + box.height - 40, {
		steps: toTop ? 6 : 8
	});
}

/** Opens YouTube's settings menu with a real click (pointer already on the bar). */
async function openSettingsMenu(page: Page): Promise<void> {
	const gear = page.locator(".ytp-settings-button");
	await expect(gear).toBeVisible({ timeout: 5_000 });
	await gear.click();
	await expect(page.locator(".ytp-settings-menu:not(#yte-feature-menu)")).toBeVisible({
		timeout: 5_000
	});
}

/** Parks the pointer on the Audio track row so the menu stays open for the caption dwell. */
async function parkPointerOnAudioRow(page: Page): Promise<void> {
	const row = page.locator(".ytp-menuitem").filter({ hasText: "Audio track" }).first();
	await expect(row).toBeVisible({ timeout: 5_000 });
	const box = await row.boundingBox();
	if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
}

/** Reads the settings menu's Audio track row value (the visible proof). */
async function readAudioTrackRow(page: Page): Promise<string> {
	const row = page.locator(".ytp-menuitem").filter({ hasText: "Audio track" }).first();
	await expect(row).toBeVisible({ timeout: 5_000 });
	return (await row.innerText()).replace(/\s+/g, " ").trim();
}

/** Selects one offered track by id through the player API; false when the video offers no such id. */
async function selectTrackById(page: Page, trackId: string): Promise<boolean> {
	return page.evaluate(async (wanted) => {
		// tsx keepNames shim (audioOriginal.ts precedent).
		(window as unknown as { __name?: (fn: unknown) => unknown }).__name ??= (fn) => fn;
		const player = document.querySelector<
			HTMLDivElement & {
				getAvailableAudioTracks?: () =>
					| Promise<Record<string, unknown>[]>
					| Record<string, unknown>[];
				setAudioTrack?: (track: Record<string, unknown>) => unknown;
			}
		>("div#movie_player");
		if (!player?.getAvailableAudioTracks || !player.setAudioTrack) return false;
		const idOf = (value: unknown): null | string => {
			if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
			const track = value as Record<string, unknown>;
			return typeof track.id === "string" && typeof track.isAutoDubbed === "boolean"
				? track.id
				: null;
		};
		const tracks = await player.getAvailableAudioTracks();
		const raw = tracks.find(
			(candidate) =>
				idOf(candidate) === wanted || Object.values(candidate).some((v) => idOf(v) === wanted)
		);
		if (!raw) return false;
		await player.setAudioTrack(raw);
		return true;
	}, trackId);
}

/** Puts the player on the given track, failing by name when the selection does not land. */
async function stageTrackById(page: Page, trackId: string): Promise<void> {
	if (await waitForTrackId(page, trackId, 5_000)) return;
	if (!(await selectTrackById(page, trackId))) {
		throw new Error(`this video offers no track with id ${trackId} to stage`);
	}
	if (await waitForTrackId(page, trackId, 10_000)) return;
	// One retry: the selection can land while the player is still re-picking tracks.
	await selectTrackById(page, trackId);
	if (await waitForTrackId(page, trackId, 10_000)) return;
	const current = await getAudioTrack(page);
	throw new Error(
		`the player did not take the staged track ${trackId} (reads ${JSON.stringify(current)})`
	);
}

/** The language part of a track id ("es-419.3" → "es-419"), as findPreferredTrack compares it. */
function trackLanguage(trackId: string): string {
	const dot = trackId.lastIndexOf(".");
	return (dot === -1 ? trackId : trackId.slice(0, dot)).toLowerCase();
}

async function waitForTrackId(page: Page, trackId: string, timeout: number): Promise<boolean> {
	return expect
		.poll(() => getCurrentTrackId(page), { timeout })
		.toBe(trackId)
		.then(() => true)
		.catch(() => false);
}

/**
 * Preferred audio language: the base clip prefers Japanese over Spanish (Latinoamérica) on
 * the multiLanguageAudio fixture, which offers the Spanish creator track but no Japanese
 * one, so the second preference must win — gate = the spec's getAudioTrack() language read
 * plus the settings menu's Audio track row, read before and after (audioOriginal pattern).
 * The settings clip proves allowAutoDubbed on the dubbedAudio fixture: with the flag off the
 * preferred language (offered only auto-dubbed) is ignored and playback stays on a
 * non-auto-dubbed track through a bounded stay gate; flipping the flag on applies through
 * onConfigChange and lands on the auto-dubbed track. Sound matters (the language changes),
 * so both clips record tab audio.
 */
export const preferredAudioLanguage: FeatureDemo<"preferredAudioLanguage"> = {
	base: {
		audio: true,
		caption: "Preferred audio language",
		id: "preferredAudioLanguage",
		pageType: "watch",
		requirements: ["multiLanguageAudio"],
		run: async (page) => {
			const startTrack = await getAudioTrack(page);
			if (!startTrack) throw new Error("the player reports no audio track to switch from");
			expect(trackLanguage(startTrack.id)).not.toBe("es-419");

			// Pre-state on camera: the menu's Audio track row reads the original.
			await movePointer(page, false);
			await showCaption(page, "The player starts on its original track");
			await openSettingsMenu(page);
			const beforeText = await readAudioTrackRow(page);
			await page.waitForTimeout(2000);
			await hideCaption(page);
			await movePointer(page, true);

			// Japanese is not offered, so the second preference has to win (the spec's flow).
			await showCaption(page, "Japanese is missing, so the next choice wins");
			await setOption(page, "preferredAudioLanguage.languages", "ja\nes-419");
			await setOption(page, "preferredAudioLanguage.allowAutoDubbed", false);
			await enableFeature(page, "preferredAudioLanguage.enabled");
			await expect
				.poll(
					async () => {
						const track = await getAudioTrack(page);
						return track ? trackLanguage(track.id) : null;
					},
					{ intervals: [500], timeout: 10_000 }
				)
				.toBe("es-419");
			await page.waitForTimeout(2000);
			await hideCaption(page);

			// Post-state on camera: the row now reads the preferred track.
			await closeSettingsMenu(page);
			await movePointer(page, false);
			await openSettingsMenu(page);
			const afterText = await readAudioTrackRow(page);
			expect(afterText).not.toBe(beforeText);
			await parkPointerOnAudioRow(page);
			await showCaption(page, "The menu now shows Spanish selected");
			await page.waitForTimeout(2200);
			await expect(page.locator(".ytp-settings-menu:not(#yte-feature-menu)").first()).toBeVisible();
			await hideCaption(page);
		},
		siteKey: "preferred-audio-language"
	},
	featureId: "preferredAudioLanguage",
	settings: {
		"preferredAudioLanguage.allowAutoDubbed": {
			audio: true,
			caption: "Allow auto-dubbed tracks",
			id: "preferredAudioLanguageAllowAutoDubbed",
			pageType: "watch",
			requirements: ["dubbedAudio"],
			run: async (page) => {
				// Runtime discovery: the fixture only guarantees *some* auto-dubbed offer, and
				// the flag can only be proven on a language with no same-language original.
				await expect
					.poll(() => discoverAutoDubbedTarget(page), { intervals: [500], timeout: 15_000 })
					.not.toBeNull();
				const target = await discoverAutoDubbedTarget(page);
				if (!target) {
					throw new Error(
						"this video offers no auto-dubbed track without a same-language original to prefer"
					);
				}
				const tracks = (await listAudioTracks(page)).filter(
					(track) => track.name !== "Default" && track.id !== "und"
				);
				const staged = tracks.find(
					(track) => !track.isAutoDubbed && trackLanguage(track.id) !== target.language
				);
				if (!staged) {
					throw new Error("this video offers no non-auto-dubbed track to stage playback on");
				}
				await stageTrackById(page, staged.id);

				// Pre-state on camera: the menu's Audio track row reads the staged track.
				await movePointer(page, false);
				await showCaption(page, "The preferred language is only auto-dubbed");
				await openSettingsMenu(page);
				const beforeText = await readAudioTrackRow(page);
				await page.waitForTimeout(2000);
				await hideCaption(page);
				await movePointer(page, true);

				// Flag off: the auto-dubbed match is filtered out, so playback settles on a
				// non-auto-dubbed track and stays there. The settle wait gives the feature's
				// retry its chance to act before the stay gate reads the settled track.
				await showCaption(page, "With auto-dubbed off, playback stays original");
				await setOption(page, "preferredAudioLanguage.languages", target.language);
				await setOption(page, "preferredAudioLanguage.allowAutoDubbed", false);
				await enableFeature(page, "preferredAudioLanguage.enabled");
				await page.waitForTimeout(2000);
				const settled = await getAudioTrack(page);
				if (!settled) throw new Error("the player reports no audio track after enabling");
				expect(settled.isAutoDubbed).toBe(false);
				expect(trackLanguage(settled.id)).not.toBe(target.language);
				await expectToStay(() => getCurrentTrackId(page), settled.id, {
					durationMs: 2000,
					intervalMs: 250,
					page
				});
				await hideCaption(page);

				// Flag on: onConfigChange reapplies and the auto-dubbed track lands.
				await showCaption(page, "Turning it on lets the auto-dubbed track play");
				await setOption(page, "preferredAudioLanguage.allowAutoDubbed", true);
				await expect
					.poll(
						async () => {
							const track = await getAudioTrack(page);
							return track?.isAutoDubbed === true && trackLanguage(track.id) === target.language;
						},
						{ intervals: [500], timeout: 10_000 }
					)
					.toBe(true);
				await page.waitForTimeout(2000);
				await hideCaption(page);

				// Post-state on camera: the row now reads the auto-dubbed track.
				await closeSettingsMenu(page);
				await movePointer(page, false);
				await openSettingsMenu(page);
				const afterText = await readAudioTrackRow(page);
				expect(afterText).not.toBe(beforeText);
				await parkPointerOnAudioRow(page);
				await showCaption(page, "The menu now shows the auto-dubbed track");
				await page.waitForTimeout(2200);
				await expect(
					page.locator(".ytp-settings-menu:not(#yte-feature-menu)").first()
				).toBeVisible();
				await hideCaption(page);
			},
			siteKey: "allow-auto-dubbed-tracks"
		}
	}
};
