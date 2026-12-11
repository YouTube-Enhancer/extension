import type { Page } from "@playwright/test";

import { existsSync } from "fs";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import { join } from "path";

import type { PageType } from "@/src/features/_registry/types";

import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { ensureTestCapableDist } from "@/tests/globalSetup";
import { createExtensionContext } from "@/tests/harness/context";
import { assertNoExtensionErrors, watchContextExtensionErrors } from "@/tests/harness/errors";

import type { DemoManifest, DemoManifestEntry, DemoScenario } from "./types";

export const OUT_DIR = join(process.cwd(), "demos", "out");
const RAW_DIR = join(OUT_DIR, "raw");
const MANIFEST_PATH = join(OUT_DIR, "manifest.json");
/** Settled beat between navigation and the marker, so the trim starts on a calm page. */
const SETTLE_MS = 1500;
/** Lead before the marker on silent scenarios: shows the pre-action state. */
const LEAD_MS = 300;
/** Pages whose demo should show a running player, not a paused frame. */
const PLAYER_PAGES: PageType[] = ["live", "shorts", "watch"];

export async function loadManifest(): Promise<DemoManifest> {
	if (!existsSync(MANIFEST_PATH)) return { entries: [], version: 1 };
	const parsed = JSON.parse(await readFile(MANIFEST_PATH, "utf8")) as DemoManifest;
	if (parsed.version !== 1 || !Array.isArray(parsed.entries)) {
		throw new Error(
			`${MANIFEST_PATH} is unreadable (wrong version or shape); re-record or delete it`
		);
	}
	return parsed;
}

/**
 * Records one scenario end to end: extension context with `recordVideo`
 * (the test runner's `use.video` never reaches this factory), fresh page,
 * navigate + settle, optional audio tap, the scenario itself, then finalize
 * the video and upsert the manifest entry.
 *
 * Sequential by construction (one context at a time) — the same throttle
 * rule as the E2E suite: never concurrent with `pnpm test`.
 */
export async function runScenario(
	scenario: DemoScenario,
	browserName: "chromium" | "firefox" = "chromium"
): Promise<void> {
	// Synchronous build gate (returns void): rebuilds the test-capable dist when stale.
	ensureTestCapableDist();
	await mkdir(RAW_DIR, { recursive: true });
	const { context } = await createExtensionContext(browserName, {
		recordVideo: { dir: RAW_DIR, size: { height: 720, width: 1280 } }
	});
	// The E2E fixture asserts this for every test; a demo must not record a
	// feature that threw its way through the run.
	const extensionErrors = watchContextExtensionErrors(context);
	try {
		const page = await context.newPage();
		const pageCreatedAt = Date.now();
		await navigateToPageType(page, scenario.pageType);
		if (PLAYER_PAGES.includes(scenario.pageType)) await ensureVideoPlaying(page);
		await page.waitForTimeout(SETTLE_MS);
		const marker = Date.now();

		let audioStartMs: null | number = null;
		if (scenario.audio) {
			await installAudioTap(page);
			audioStartMs = await startAudioRecorder(page);
		}
		// Audio: the recorder's start is the shared A/V origin (sync beats
		// lead). Silent: trim 300 ms before the marker to show the settled
		// pre-action state.
		const startOffsetMs = (audioStartMs ?? marker - LEAD_MS) - pageCreatedAt;

		let failure: unknown = null;
		try {
			await scenario.run(page);
		} catch (error) {
			failure = error;
		} finally {
			// The audio must stop even when the sanity assertion fails: the raw
			// file is evidence for the failure, not a file to leak.
			if (scenario.audio && audioStartMs !== null) {
				const base64 = await stopAudioRecorder(page).catch(() => null);
				if (base64) {
					await writeFile(
						join(RAW_DIR, `${scenario.id}.audio.webm`),
						Buffer.from(base64, "base64")
					);
				}
			}
		}

		const pageVideo = page.video();
		if (!pageVideo) throw new Error("page.video() was null: recordVideo never reached the context");
		await page.close();
		// The file finalizes with its page; it already lives in RAW_DIR
		// (recordVideo.dir), so the rename stays on one volume. The rename runs
		// on the failure path too: a failed scenario's recording is evidence.
		const recorded = await pageVideo.path();
		const videoTarget = join(RAW_DIR, `${scenario.id}.video.webm`);
		if (recorded !== videoTarget) await rename(recorded, videoTarget);

		if (failure !== null) {
			throw failure instanceof Error
				? failure
				: new Error(`scenario failed: ${JSON.stringify(failure)}`);
		}

		// A demo of a feature that errored is not a demo: fail before the
		// manifest records it (the raw webm stays on disk for inspection).
		assertNoExtensionErrors(extensionErrors, scenario.id);

		await upsertManifestEntry({
			audio: scenario.audio === true,
			audioFile: scenario.audio === true ? `raw/${scenario.id}.audio.webm` : null,
			audioStartMs,
			caption: scenario.caption,
			featureId: scenario.featureId,
			id: scenario.id,
			pageType: scenario.pageType,
			recordedAt: new Date().toISOString(),
			siteKey: scenario.siteKey,
			startOffsetMs: Math.max(0, Math.round(startOffsetMs)),
			video: `raw/${scenario.id}.video.webm`
		});
	} finally {
		await context.close();
	}
}

/**
 * Waits for the player to actually run: a demo that opens on a paused frame
 * reads as broken. A key press grants the transient activation an unmuted
 * `play()` needs; a still-paused player after that is a hard failure, not
 * something to record around.
 */
async function ensureVideoPlaying(page: Page): Promise<void> {
	await page.keyboard.press("ShiftLeft");
	await page.evaluate(async () => {
		const video =
			document.querySelector<HTMLVideoElement>("#movie_player video") ??
			document.querySelector<HTMLVideoElement>("video");
		if (!video) return;
		if (video.paused) {
			try {
				await video.play();
			} catch {
				// retried by the poll below after the gesture lands
			}
		}
	});
	await page.waitForFunction(
		() => {
			const video =
				document.querySelector<HTMLVideoElement>("#movie_player video") ??
				document.querySelector<HTMLVideoElement>("video");
			return !!video && !video.paused && video.readyState >= 2;
		},
		{ timeout: 10_000 }
	);
}

/**
 * Installs the proven tab-audio tap (plan 002 Step 2): MediaElementSource ->
 * GainNode (synced to `volumechange`, because Chrome taps the element
 * pre-volume) -> MediaStreamDestination. The recorder itself starts in
 * {@link startAudioRecorder} so its t0 is measurable.
 *
 * No named function expressions inside `page.evaluate`: esbuild's `keepNames`
 * wraps those in a `__name` helper that does not exist page-side — inline
 * arrows only.
 */
async function installAudioTap(page: Page): Promise<void> {
	await page.keyboard.press("ShiftLeft");
	const state = await page.evaluate(async () => {
		const video =
			document.querySelector<HTMLVideoElement>("#movie_player video") ??
			document.querySelector<HTMLVideoElement>("video");
		if (!video) return { contextState: "none", error: "no <video> element" };
		video.muted = false;
		try {
			await video.play();
		} catch (error) {
			return { contextState: "none", error: `video.play() rejected: ${String(error)}` };
		}
		const ctx = new AudioContext();
		const source = ctx.createMediaElementSource(video);
		const dest = ctx.createMediaStreamDestination();
		const gain = ctx.createGain();
		gain.gain.value = video.muted ? 0 : video.volume;
		source.connect(gain);
		gain.connect(dest);
		const handle = { chunks: [] as Blob[], dest, gain, recorder: null as MediaRecorder | null };
		video.addEventListener("volumechange", () => {
			handle.gain.gain.setTargetAtTime(video.muted ? 0 : video.volume, ctx.currentTime, 0.01);
		});
		await ctx.resume();
		(window as unknown as { __yteDemoAudio: unknown }).__yteDemoAudio = handle;
		for (let i = 0; i < 40 && ctx.state !== "running"; i++) {
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
		return { contextState: ctx.state, error: null };
	});
	if (state.error || state.contextState !== "running") {
		throw new Error(`audio tap did not install: ${JSON.stringify(state)}`);
	}
}

/** Starts the in-page recorder; returns its wall-clock origin (midpoint of the round trip). */
async function startAudioRecorder(page: Page): Promise<number> {
	const before = Date.now();
	await page.evaluate(() => {
		const { __yteDemoAudio: handle } = window as unknown as {
			__yteDemoAudio: {
				chunks: Blob[];
				dest: MediaStreamAudioDestinationNode;
				recorder: MediaRecorder | null;
			};
		};
		const recorder = new MediaRecorder(handle.dest.stream, { mimeType: "audio/webm" });
		handle.chunks.length = 0;
		recorder.ondataavailable = (event) => handle.chunks.push(event.data);
		recorder.start();
		handle.recorder = recorder;
	});
	return (before + Date.now()) / 2;
}

/** Stops the recorder and returns the captured audio as base64. */
async function stopAudioRecorder(page: Page): Promise<string> {
	return await page.evaluate(async () => {
		const { __yteDemoAudio: handle } = window as unknown as {
			__yteDemoAudio: { chunks: Blob[]; recorder: MediaRecorder | null };
		};
		if (!handle.recorder) throw new Error("audio recorder was never started");
		const done = new Promise<void>((resolve) => (handle.recorder!.onstop = () => resolve()));
		handle.recorder.stop();
		await done;
		const blob = new Blob(handle.chunks, { type: "audio/webm" });
		const buffer = await blob.arrayBuffer();
		let binary = "";
		const bytes = new Uint8Array(buffer);
		for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
		return btoa(binary);
	});
}

/** Upserts by `id`: partial `--only` runs accumulate, never clobber, the manifest. */
async function upsertManifestEntry(entry: DemoManifestEntry): Promise<void> {
	const manifest = await loadManifest();
	const rest = manifest.entries.filter((existing) => existing.id !== entry.id);
	const entries = [...rest, entry].sort((a, b) => a.id.localeCompare(b.id));
	await mkdir(OUT_DIR, { recursive: true });
	await writeFile(MANIFEST_PATH, `${JSON.stringify({ entries, version: 1 }, null, 2)}\n`, "utf8");
}
