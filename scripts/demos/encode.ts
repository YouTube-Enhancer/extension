import { spawnSync } from "child_process";
import { existsSync, rmSync, statSync } from "fs";
import { basename, join } from "path";

import type { DemoManifest, DemoManifestEntry } from "./types";

import { OUT_DIR } from "./runScenario";

const log = (message: string) => console.log(`[encode] ${message}`);
/**
 * Hard ceiling per file. Clips record at 1080p (runScenario's
 * DEFAULT_RECORD_SIZE) for layout truth (a wider viewport fits more grid
 * columns, captions are authored 1.5x), but the encode downscales to
 * 1280x720, so the shipped bytes are the old 720p bytes: the
 * screen-recording profile kept a 30 s worst case near 2.3 MB at 720p,
 * so 3 MB only catches a bitrate regression. The site serves these.
 */
const MAX_BYTES = 3_000_000;
/** The encode contract: every shipped mp4 is 720p, whatever the recording was. */
const OUTPUT_SIZE = { height: 720, width: 1280 };
/** Stills trade the duration floor for a byte budget. */
const MAX_STILL_BYTES = 500_000;
/** Clips run4-30 s: the maintainer relaxed the cap (2026-12-12) — demos may run longer when the story needs it; the floor still rejects a video of nothing. */
const MIN_SECONDS = 4;
const MAX_SECONDS = 30;
const LEVEL_CAP = "loudnorm=I=-18:TP=-2:LRA=11";
/** Entries recorded before `recordSize` was stored were all 720p. */
const LEGACY_RECORD_SIZE = { height: 720, width: 1280 };

type FfmpegResult = { ok: boolean; output: string };

/** Encodes every entry (all, or a subset by id); throws with all failures listed. */
export function encodeAll(manifest: DemoManifest, ids?: string[]): void {
	const selected = ids
		? manifest.entries.filter((entry) => ids.includes(entry.id))
		: manifest.entries;
	if (selected.length === 0) {
		throw new Error(
			ids ? `none of [${ids.join(", ")}] are in the manifest` : "manifest has no entries to encode"
		);
	}
	const failures: string[] = [];
	for (const entry of selected) {
		try {
			encodeEntry(entry);
		} catch (error) {
			failures.push(error instanceof Error ? error.message : String(error));
		}
	}
	if (failures.length > 0) {
		throw new Error(
			`encode failed for ${failures.length} entr${failures.length === 1 ? "y" : "ies"}:\n${failures.join("\n")}`
		);
	}
}

/** Encodes one manifest entry: trimmed WebM -> 720p h264 MP4, validated. */
export function encodeEntry(entry: DemoManifestEntry): void {
	if ((entry.kind ?? "video") === "still") {
		encodeStill(entry);
		return;
	}
	if (!entry.video) throw new Error(`${entry.id}: manifest entry has no video file`);
	const videoFile = join(OUT_DIR, entry.video);
	if (!existsSync(videoFile)) throw new Error(`${entry.id}: raw video missing at ${videoFile}`);
	const trimSec = entry.startOffsetMs / 1000;
	const target = join(OUT_DIR, `${entry.id}.mp4`);
	// The raw is the viewport truth: it must match what the scenario recorded
	// at (recordSize, or 720p for entries predating the field), before any
	// scaling can hide a recording-size regression.
	const raw = probe(videoFile);
	const { height: expectedHeight, width: expectedWidth } = entry.recordSize ?? LEGACY_RECORD_SIZE;
	if (raw.width !== expectedWidth || raw.height !== expectedHeight) {
		throw new Error(
			`${entry.id}: raw geometry ${raw.width}x${raw.height}, expected ${expectedWidth}x${expectedHeight} (recordSize)`
		);
	}
	const args = ["-ss", String(trimSec), "-i", videoFile];
	if (entry.audio && entry.audioFile) {
		const audioFile = join(OUT_DIR, entry.audioFile);
		if (!existsSync(audioFile)) throw new Error(`${entry.id}: raw audio missing at ${audioFile}`);
		// Audio needs no -ss: by construction startOffsetMs lands the video at
		// the audio file's t0 (both origins are audioStartMs).
		args.push("-i", audioFile);
	}
	// Screen-recording profile: UI content (flat colours, text) compresses
	// hard, so CRF 30 with the slower preset is visually transparent here
	// (probed against the raw: SSIM >= 0.975, 3x zoom on CJK text identical)
	// at roughly a third of the old bitrate. The raw is 25 fps; forcing 30
	// duplicated a fifth of the frames, so encode at the source rate.
	args.push(
		"-c:v",
		"libx264",
		"-profile:v",
		"high",
		"-crf",
		"30",
		"-preset",
		"slower",
		"-pix_fmt",
		"yuv420p",
		"-r",
		"25",
		"-movflags",
		"+faststart"
	);
	// Output contract: always 1280x720. Recording at 1080p buys the layout
	// (the viewport-relative grid fits more columns, captions are authored
	// 1.5x), while the shipped library stays 720p: uniform with the clips
	// already on the site, ~2.25x fewer pixels to encode, and captions land
	// at their pre-1080p visual size after the 2/3 downscale. 1920x1080 ->
	// 1280x720 is the exact aspect ratio, so nothing is cropped or padded.
	args.push("-vf", `scale=${OUTPUT_SIZE.width}:${OUTPUT_SIZE.height}`);
	if (entry.audio && entry.audioFile) {
		args.push("-c:a", "aac", "-b:a", "96k", "-af", LEVEL_CAP, "-shortest");
	} else {
		args.push("-an");
	}
	args.push(target);
	const video = runFfmpeg(args);
	if (!video.ok) throw new Error(`${entry.id}: video encode failed:\n${video.output}`);

	const { codec, duration, height, width } = probe(target);
	const { size } = statSync(target);
	// The output is checked against the encode contract (always 720p), not
	// against recordSize: the raw check above owns the viewport truth.
	if (codec !== "h264" || width !== OUTPUT_SIZE.width || height !== OUTPUT_SIZE.height) {
		throw new Error(
			`${entry.id}: unexpected output geometry/codec (${codec} ${width}x${height}, expected ${OUTPUT_SIZE.width}x${OUTPUT_SIZE.height})`
		);
	}
	if (duration < MIN_SECONDS || duration > MAX_SECONDS) {
		throw new Error(
			`${entry.id}: duration ${duration.toFixed(1)}s outside ${MIN_SECONDS}-${MAX_SECONDS}s`
		);
	}
	if (size > MAX_BYTES) {
		throw new Error(`${entry.id}: ${size} bytes exceeds the ${MAX_BYTES} byte budget`);
	}
	log(
		`${entry.id} -> ${entry.id}.mp4 (${duration.toFixed(1)}s, ${Math.round(size / 1024)} KB${entry.audio ? ", with audio" : ""})`
	);
}

/**
 * Stills: geometry + byte budget instead of the video floors. A PNG over
 * budget is re-encoded to JPEG q90; the emit step picks whichever of
 * `<id>.still.png` / `<id>.still.jpg` exists, so no manifest rewrite is
 * needed here.
 */
function encodeStill(entry: DemoManifestEntry): void {
	const png = join(OUT_DIR, `${entry.id}.still.png`);
	const jpg = join(OUT_DIR, `${entry.id}.still.jpg`);
	if (!existsSync(png)) throw new Error(`${entry.id}: still missing at ${png}`);
	let file = png;
	if (statSync(png).size > MAX_STILL_BYTES) {
		const converted = runFfmpeg(["-i", png, "-q:v", "90", jpg]);
		if (!converted.ok || !existsSync(jpg)) {
			throw new Error(`${entry.id}: still re-encode to JPEG failed:\n${converted.output}`);
		}
		// Drop the rejected PNG: the emit step prefers `.png` when both exist,
		// so leaving it would ship the over-budget file the fallback replaced.
		rmSync(png, { force: true });
		file = jpg;
	}
	const { codec, height, width } = probe(file);
	const { height: expectedHeight, width: expectedWidth } = entry.recordSize ?? LEGACY_RECORD_SIZE;
	if (width !== expectedWidth || height !== expectedHeight) {
		throw new Error(
			`${entry.id}: unexpected still geometry ${width}x${height}, expected ${expectedWidth}x${expectedHeight}`
		);
	}
	if (!["jpeg", "mjpeg", "png"].includes(codec)) {
		throw new Error(`${entry.id}: unexpected still codec ${codec}`);
	}
	const { size } = statSync(file);
	if (size > MAX_STILL_BYTES) {
		throw new Error(`${entry.id}: ${size} bytes exceeds the ${MAX_STILL_BYTES} byte still budget`);
	}
	log(`${entry.id} -> ${basename(file)} (${Math.round(size / 1024)} KB, still)`);
}

function probe(file: string): { codec: string; duration: number; height: number; width: number } {
	const result = spawnSync(
		"ffprobe",
		[
			"-v",
			"error",
			"-select_streams",
			"v:0",
			"-show_entries",
			"stream=codec_name,width,height",
			"-show_entries",
			"format=duration",
			"-of",
			"default=noprint_wrappers=1",
			file
		],
		{ encoding: "utf8", windowsHide: true }
	);
	const output = `${result.stdout ?? ""}`;
	const codec = output.match(/codec_name=(\S+)/)?.[1] ?? "unknown";
	const width = Number(output.match(/width=(\d+)/)?.[1] ?? 0);
	const height = Number(output.match(/height=(\d+)/)?.[1] ?? 0);
	const duration = Number(output.match(/duration=([\d.]+)/)?.[1] ?? 0);
	return { codec, duration, height, width };
}

function runFfmpeg(args: string[]): FfmpegResult {
	const result = spawnSync("ffmpeg", ["-hide_banner", "-y", ...args], {
		encoding: "utf8",
		windowsHide: true
	});
	const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
	if (result.error) return { ok: false, output: `${result.error.message}\n${output}` };
	// ffmpeg exits 0 on success; a filter typo or missing input lands here.
	return { ok: result.status === 0, output };
}
