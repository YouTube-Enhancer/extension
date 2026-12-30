import type { Page } from "@playwright/test";

import { existsSync } from "fs";
import { mkdir, readFile, rename, rm, writeFile } from "fs/promises";
import { join } from "path";

import type { PageType } from "@/src/features/_registry/types";

import { hasAuthState } from "@/src/utils/_tests/auth";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { ensureSponsorBlock } from "@/src/utils/_tests/sponsorBlock";
import { ensureTestCapableDist } from "@/tests/globalSetup";
import { createExtensionContext } from "@/tests/harness/context";
import { assertNoExtensionErrors, watchContextExtensionErrors } from "@/tests/harness/errors";

import type { DemoManifest, DemoManifestEntry, DemoScenario } from "./types";

import { computeScenarioHash } from "./scenarioHash";
import { resolveSubjectCapabilities } from "./subjectCapabilities";
import { detectTrimMarkerEndMs, hideTrimMarker, showTrimMarker } from "./trimMarker";

export const OUT_DIR = join(process.cwd(), "demos", "out");
const RAW_DIR = join(OUT_DIR, "raw");
const MANIFEST_PATH = join(OUT_DIR, "manifest.json");
/**
 * Recording size for every clip unless the scenario overrides it (maintainer
 * direction 2026-12-23: all demos at 1080p). The context viewport is set to
 * the same size: `recordVideo.size` scales the page to itself when the two
 * differ, and a 720p viewport would keep the 720p grid caps regardless of the
 * video frame.
 */
export const DEFAULT_RECORD_SIZE: { height: number; width: number } = { height: 1080, width: 1920 };
/** Settled beat between navigation and the marker, so the trim starts on a calm page. */
const SETTLE_MS = 1500;
/** The trim marker's on-screen time inside the settle window; the rest stays calm after it. */
const FLASH_MS = 900;
/** Lead before the run on silent scenarios: shows the pre-action state. */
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
	// Configuration errors fail before any browser work.
	const kind = scenario.kind ?? "video";
	if (kind === "still" && !scenario.alt) {
		throw new Error(`${scenario.id}: kind "still" requires alt text`);
	}
	if (kind === "still" && scenario.audio) {
		throw new Error(`${scenario.id}: audio makes no sense on a still`);
	}
	if (scenario.requiresAuth && !hasAuthState()) {
		throw new Error(`${scenario.id}: requires the auth profile — run \`pnpm run test:auth\` first`);
	}
	// Unresolvable clip ids fail here, before a recording is spent on them.
	const scenarioHash = computeScenarioHash(scenario.id);
	// Synchronous build gate (returns void): rebuilds the test-capable dist when stale.
	ensureTestCapableDist();
	await mkdir(RAW_DIR, { recursive: true });
	const recordSize = scenario.recordSize ?? DEFAULT_RECORD_SIZE;
	const { context, userDataDir } = await createExtensionContext(browserName, {
		// SponsorBlock clips load the real extension alongside ours; resolved
		// before launch (extensions reach the browser as command-line
		// arguments), the same download-once path the specs' fixture uses.
		// An empty list launches single-extension, exactly as before.
		extraExtensions: scenario.sponsorBlock ? [await ensureSponsorBlock()] : [],
		// Stills need no video pipeline: no recordVideo, no webm to finalize.
		...(kind === "video" ? { recordVideo: { dir: RAW_DIR, size: recordSize } } : {}),
		viewport: recordSize
	});
	// The E2E fixture asserts this for every test; a demo must not record a
	// feature that threw its way through the run.
	const extensionErrors = watchContextExtensionErrors(context);
	try {
		const page = await context.newPage();
		// Every capture ships dark (maintainer direction): flip YouTube's
		// PREF f6 dark bit before the first navigation, as a self-expiring
		// cookie — the profile returns to its own theme within the hour and
		// storageState is never rewritten.
		const jar = await context.cookies("https://www.youtube.com");
		const existing = jar.find(({ name }) => name === "PREF");
		const params = new URLSearchParams(existing?.value ?? "");
		const flags = Number.parseInt(params.get("f6") ?? "0", 16) || 0;
		if ((flags & 0x400) === 0) {
			params.set("f6", (flags | 0x400).toString(16));
			await context.addCookies([
				{
					domain: ".youtube.com",
					expires: Math.floor(Date.now() / 1000) + 3600,
					name: "PREF",
					path: "/",
					value: params.toString()
				}
			]);
		}
		// Declared content subjects are staged by the infra (generic bounded
		// scans, see subjectCapabilities.ts) before any scenario staging; an
		// unsatisfiable subject throws CapabilityBlockedError and the caller
		// records a BLOCKED verdict instead of a clip.
		if (scenario.capabilities?.length) await resolveSubjectCapabilities(page, scenario);
		// Scenario-specific account staging (it must stay
		// out of the 4-30 s clip — e.g. watchToTheEnd creating a history
		// entry).
		if (scenario.setup) await scenario.setup(page);
		await navigateToPageType(page, scenario.pageType, scenario.requirements);
		// Scenarios whose mechanism runs on synthetic events (shortsAutoScroll
		// dispatches its own timeupdates) do not need the player to actually
		// run — and on the shorts fixture a real play() never settles, which
		// used to hang the run forever.
		if (!scenario.skipPlaybackCheck && PLAYER_PAGES.includes(scenario.pageType)) {
			await ensureVideoPlaying(page);
		}
		// Video: flash the trim marker through most of the settle window, then
		// let the page sit calm for the rest. The trim origin is read back from
		// the recorded frames afterwards: wall anchors (page creation, settle
		// marker) drift from the video timeline by the time-to-first-paint,
		// which used to eat the first second of every clip's opening.
		let flashOffAt: null | number = null;
		if (kind === "video") {
			await showTrimMarker(page);
			await page.waitForTimeout(FLASH_MS);
			await hideTrimMarker(page);
			flashOffAt = Date.now();
			await page.waitForTimeout(SETTLE_MS - FLASH_MS);
		} else {
			await page.waitForTimeout(SETTLE_MS);
		}

		let audioStartMs: null | number = null;
		if (scenario.audio) {
			await installAudioTap(page);
			audioStartMs = await startAudioRecorder(page);
		}

		const runStartedAt = Date.now();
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

		let videoTarget: null | string = null;
		if (kind === "still") {
			// Stills have no video to finalize, and a failed run leaves no
			// artifact behind at all (screenshot happens only on success).
			if (failure !== null) {
				throw failure instanceof Error
					? failure
					: new Error(`scenario failed: ${JSON.stringify(failure)}`);
			}
			await page.screenshot({ path: join(OUT_DIR, `${scenario.id}.still.png`), type: "png" });
			await page.close();
		} else {
			const pageVideo = page.video();
			if (!pageVideo)
				throw new Error("page.video() was null: recordVideo never reached the context");
			await page.close();
			// The file finalizes with its page; it already lives in RAW_DIR
			// (recordVideo.dir), so the rename stays on one volume. The rename runs
			// on the failure path too: a failed scenario's recording is evidence.
			const recorded = await pageVideo.path();
			videoTarget = join(RAW_DIR, `${scenario.id}.video.webm`);
			if (recorded !== videoTarget) await rename(recorded, videoTarget);
			if (failure !== null) {
				throw failure instanceof Error
					? failure
					: new Error(`scenario failed: ${JSON.stringify(failure)}`);
			}
		}

		// A demo of a feature that errored is not a demo: fail before the
		// manifest records it (the raw webm stays on disk for inspection).
		assertNoExtensionErrors(extensionErrors, scenario.id);

		// Anchor the trim to the marker frames: origin = flash end plus the wall
		// time from flash-off to the run, minus the silent lead. Audio keeps the
		// run-start alignment instead, so the audio file's t0 still lands on the
		// first video frame of the clip (sync beats lead).
		let startOffsetMs = 0;
		if (kind === "video") {
			if (!videoTarget || flashOffAt === null) {
				throw new Error(`${scenario.id}: trim marker state missing (flashOffAt/videoTarget)`);
			}
			const flashEndMs = detectTrimMarkerEndMs(videoTarget);
			startOffsetMs = flashEndMs + (runStartedAt - flashOffAt) - (scenario.audio ? 0 : LEAD_MS);
		}

		await upsertManifestEntry({
			alt: scenario.alt,
			audio: scenario.audio === true,
			audioFile: scenario.audio === true ? `raw/${scenario.id}.audio.webm` : null,
			audioStartMs,
			caption: scenario.caption,
			featureId: scenario.featureId,
			id: scenario.id,
			kind,
			pageType: scenario.pageType,
			recordedAt: new Date().toISOString(),
			recordSize,
			scenarioHash,
			siteKey: scenario.siteKey,
			startOffsetMs: Math.max(0, Math.round(startOffsetMs)),
			video: kind === "video" ? `raw/${scenario.id}.video.webm` : undefined
		});
	} finally {
		await context.close();
		// The context got a copy of the auth profile (when present) in a temp dir; a recording run
		// must not leave session copies behind in %TEMP% (mirrors tests/harness/index.ts).
		await rm(userDataDir, { force: true, recursive: true });
	}
}

/**
 * Fills `scenarioHash` for entries that predate the field (the `--stale`
 * bootstrap): the caller has already decided the recorded pixels match the
 * current files, so adopting the hash marks those clips fresh without a
 * re-record. Returns the ids adopted.
 */
export async function updateScenarioHashes(
	updates: ReadonlyMap<string, string>
): Promise<string[]> {
	const manifest = await loadManifest();
	const adopted: string[] = [];
	for (const entry of manifest.entries) {
		if (entry.scenarioHash) continue;
		const hash = updates.get(entry.id);
		if (!hash) continue;
		entry.scenarioHash = hash;
		adopted.push(entry.id);
	}
	if (adopted.length > 0) await writeManifest(manifest.entries);
	return adopted;
}

/**
 * Waits for the player to actually run: a demo that opens on a paused frame
 * reads as broken. A key press grants the transient activation an unmuted
 * `play()` needs; a still-paused player after that is a hard failure, not
 * something to record around.
 */
async function ensureVideoPlaying(page: Page): Promise<void> {
	await page.keyboard.press("ShiftLeft");
	// evaluate carries no timeout of its own, and a frozen renderer (the
	// shorts fixture, probed twice: the video never plays and the call
	// never returns) would hang the run forever — race the play attempt
	// against a budget and abandon it when the budget wins.
	const playAttempt = page
		.evaluate(async () => {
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
		})
		.catch(() => undefined);
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			playAttempt,
			new Promise<never>((_resolve, reject) => {
				timer = setTimeout(
					() => reject(new Error("the play attempt never returned — the renderer looks frozen")),
					15_000
				);
			})
		]);
	} finally {
		if (timer) clearTimeout(timer);
	}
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
 * Installs the proven tab-audio tap: MediaElementSource ->
 * GainNode (synced to `volumechange`, because Chrome taps the element
 * pre-volume) -> MediaStreamDestination. The recorder itself starts in
 * {@link startAudioRecorder} so its t0 is measurable.
 *
 * Engine-aware: an element can only ever carry one MediaElementSourceNode,
 * and the extension's audio engine (monoToStereo/volumeBoost) creates one
 * too. So when `window.engine` already exists for this video the tap hangs
 * off its volumeGain (recording post-conversion audio); when it does not,
 * the tap registers itself AS the engine so features reuse this graph
 * instead of throwing on a second connect.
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
		const win = window as unknown as {
			__yteDemoAudio: unknown;
			engine?: null | {
				context: AudioContext;
				input: AudioNode;
				monoEnabled: boolean;
				source: MediaElementAudioSourceNode;
				volumeGain: GainNode;
			};
		};
		const existing = win.engine && win.engine.source.mediaElement === video ? win.engine : null;
		let ctx: AudioContext;
		let dest: MediaStreamAudioDestinationNode;
		let gain: GainNode;
		if (existing) {
			ctx = existing.context;
			dest = ctx.createMediaStreamDestination();
			gain = ctx.createGain();
			existing.volumeGain.connect(gain);
		} else {
			ctx = new AudioContext();
			const source = ctx.createMediaElementSource(video);
			dest = ctx.createMediaStreamDestination();
			gain = ctx.createGain();
			source.connect(gain);
			if (!win.engine) {
				win.engine = { context: ctx, input: source, monoEnabled: false, source, volumeGain: gain };
			}
		}
		gain.connect(dest);
		gain.gain.value = video.muted ? 0 : video.volume;
		const handle = { chunks: [] as Blob[], dest, gain, recorder: null as MediaRecorder | null };
		video.addEventListener("volumechange", () => {
			handle.gain.gain.setTargetAtTime(video.muted ? 0 : video.volume, ctx.currentTime, 0.01);
		});
		await ctx.resume();
		win.__yteDemoAudio = handle;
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
	await writeManifest([...rest, entry]);
}

/** Sorted, version-stamped write of the whole manifest (the one on-disk format). */
async function writeManifest(entries: DemoManifestEntry[]): Promise<void> {
	const sorted = [...entries].sort((a, b) => a.id.localeCompare(b.id));
	await mkdir(OUT_DIR, { recursive: true });
	await writeFile(
		MANIFEST_PATH,
		`${JSON.stringify({ entries: sorted, version: 1 }, null, 2)}\n`,
		"utf8"
	);
}
