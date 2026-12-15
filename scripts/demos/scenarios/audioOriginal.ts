import type { Page } from "@playwright/test";

import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

type Track = { id: string; isAutoDubbed: boolean };

/** Reads the player's current audio track the way the spec parses it (including the nested-descriptor unwrap). */
async function getAudioTrack(page: Page): Promise<null | Track> {
	return page.evaluate(async () => {
		// tsx keepNames shim (videoHistory.ts precedent).
		(window as unknown as { __name?: (fn: unknown) => unknown }).__name ??= (fn) => fn;
		const player = document.querySelector<
			HTMLDivElement & {
				getAudioTrack?: () => Promise<Record<string, unknown>> | Record<string, unknown>;
			}
		>("div#movie_player");
		if (!player?.getAudioTrack) return null;
		const parseTrack = (value: unknown): null | Track => {
			if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
			const track = value as Record<string, unknown>;
			if (
				typeof track.name === "string" &&
				typeof track.isDefault === "boolean" &&
				typeof track.isAutoDubbed === "boolean" &&
				typeof track.id === "string"
			) {
				return { id: track.id, isAutoDubbed: track.isAutoDubbed };
			}
			return null;
		};
		const raw: unknown = await player.getAudioTrack();
		if (!raw || typeof raw !== "object") return null;
		return parseTrack(raw) ?? Object.values(raw).map(parseTrack).find(Boolean) ?? null;
	});
}

async function isAutoDubbed(page: Page): Promise<boolean> {
	const track = await getAudioTrack(page);
	return track?.isAutoDubbed === true;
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

/** Reads the settings menu's Audio track row value (the visible proof). */
async function readAudioTrackRow(page: Page): Promise<string> {
	const row = page.locator(".ytp-menuitem").filter({ hasText: "Audio track" }).first();
	await expect(row).toBeVisible({ timeout: 5_000 });
	return (await row.innerText()).replace(/\s+/g, " ").trim();
}

/** Selects the video's auto-dubbed track through the player API; false when the video offers none. */
async function selectAutoDubbedTrack(page: Page): Promise<boolean> {
	return page.evaluate(async () => {
		// tsx keepNames shim (videoHistory.ts precedent).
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
		const describesAutoDubbed = (value: unknown): boolean => {
			if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
			const track = value as Record<string, unknown>;
			return typeof track.id === "string" && track.isAutoDubbed === true;
		};
		const tracks = await player.getAvailableAudioTracks();
		const autoDubbed = tracks.find(
			(raw) => describesAutoDubbed(raw) || Object.values(raw).some(describesAutoDubbed)
		);
		if (!autoDubbed) return false;
		await player.setAudioTrack(autoDubbed);
		return true;
	});
}

/** The spec's `requireAutoDubbedStart`, failing by name instead of test.skip (no test context here). */
async function stageAutoDubbed(page: Page): Promise<void> {
	if (await waitForAutoDubbed(page, 5_000)) return;
	if (!(await selectAutoDubbedTrack(page))) {
		throw new Error("this video offers no auto-dubbed track to switch away from");
	}
	if (await waitForAutoDubbed(page, 10_000)) return;
	// One retry: the selection can land while the player is still
	// re-picking tracks; the failure carries the read so the next
	// iteration can tell "selection ignored" from "API went away".
	await selectAutoDubbedTrack(page);
	if (await waitForAutoDubbed(page, 10_000)) return;
	const current = await getAudioTrack(page);
	throw new Error(
		`the player did not take the auto-dubbed track (reads ${JSON.stringify(current)})`
	);
}

async function waitForAutoDubbed(page: Page, timeout: number): Promise<boolean> {
	return expect
		.poll(() => isAutoDubbed(page), { timeout })
		.toBe(true)
		.then(() => true)
		.catch(() => false);
}

/**
 * Default to original audio track: on the `dubbedAudio`
 * fixture (staged auto-dubbed, the spec's precondition — fail by name if
 * it cannot be), enabling the feature switches the player to the
 * original track. Gate = the spec's API read (track no longer
 * auto-dubbed); the visible proof is YouTube's own settings menu — the
 * Audio track row's value text read before and after the enable.
 * Sound matters here (the language changes), so the tab audio records.
 */
export const audioOriginal: DemoScenario = {
	audio: true,
	caption: "Default to original audio track",
	featureId: "defaultToOriginalAudioTrack",
	id: "audioOriginal",
	pageType: "watch",
	requirements: ["dubbedAudio"],
	run: async (page) => {
		await stageAutoDubbed(page);

		// Pre-state on camera: the menu's Audio track row reads the dub.
		const player = page.locator("#movie_player");
		const box = await player.boundingBox();
		if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40, { steps: 8 });
		await openSettingsMenu(page);
		const beforeText = await readAudioTrackRow(page);
		await showCaption(page, "Turn it on and the track switches to the original");
		if (box) await page.mouse.move(box.x + box.width / 2, box.y + 60, { steps: 6 });
		// Dwell for the caption: the enable below resolves fast, so the
		// window needs its own readable hold.
		await page.waitForTimeout(2000);

		await enableFeature(page, "defaultToOriginalAudioTrack.enabled");
		await expect.poll(() => isAutoDubbed(page), { intervals: [500], timeout: 10_000 }).toBe(false);
		// Hide before the pointer drops back to the control bar.
		await hideCaption(page);

		// Post-state on camera: the row now reads the original track.
		if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40, { steps: 6 });
		await openSettingsMenu(page);
		const afterText = await readAudioTrackRow(page);
		expect(afterText).not.toBe(beforeText);
		await showCaption(page, "The menu shows the original track selected");
		// Hold the open menu (pointer resting on the gear keeps it up).
		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	siteKey: "default-to-original-audio-track"
};
