import { spawnSync } from "child_process";
import { existsSync, statSync } from "fs";
import { join } from "path";

import type { DemoManifest, DemoManifestEntry } from "./types";

import { OUT_DIR } from "./runScenario";

const log = (message: string) => console.log(`[encode] ${message}`);
/** Hard ceiling per file: today's OBS videos are ~2.5 MB; the site serves these. */
const MAX_BYTES = 3_500_000;
const MIN_SECONDS = 4;
const MAX_SECONDS = 15;
const LEVEL_CAP = "loudnorm=I=-18:TP=-2:LRA=11";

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

/** Encodes one manifest entry: trimmed WebM -> h264 MP4 (+poster), validated. */
export function encodeEntry(entry: DemoManifestEntry): void {
	const videoFile = join(OUT_DIR, entry.video);
	if (!existsSync(videoFile)) throw new Error(`${entry.id}: raw video missing at ${videoFile}`);
	const trimSec = entry.startOffsetMs / 1000;
	const target = join(OUT_DIR, `${entry.id}.mp4`);
	const args = ["-ss", String(trimSec), "-i", videoFile];
	if (entry.audio && entry.audioFile) {
		const audioFile = join(OUT_DIR, entry.audioFile);
		if (!existsSync(audioFile)) throw new Error(`${entry.id}: raw audio missing at ${audioFile}`);
		// Audio needs no -ss: by construction startOffsetMs lands the video at
		// the audio file's t0 (both origins are audioStartMs).
		args.push("-i", audioFile);
	}
	args.push(
		"-c:v",
		"libx264",
		"-profile:v",
		"high",
		"-crf",
		"21",
		"-preset",
		"slow",
		"-pix_fmt",
		"yuv420p",
		"-r",
		"30",
		"-movflags",
		"+faststart"
	);
	if (entry.audio && entry.audioFile) {
		args.push("-c:a", "aac", "-b:a", "128k", "-af", LEVEL_CAP, "-shortest");
	} else {
		args.push("-an");
	}
	args.push(target);
	const video = runFfmpeg(args);
	if (!video.ok) throw new Error(`${entry.id}: video encode failed:\n${video.output}`);

	encodePoster(videoFile, trimSec, join(OUT_DIR, `${entry.id}-poster.jpg`));

	const { codec, duration, height, width } = probe(target);
	const { size } = statSync(target);
	if (codec !== "h264" || width !== 1280 || height !== 720) {
		throw new Error(`${entry.id}: unexpected geometry/codec (${codec} ${width}x${height})`);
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
 * First non-black-ish frame after the trim point (plan: scene change, with a
 * plain frame at +0.5 s as the fallback when the filter finds nothing).
 * Output-side `-ss` keeps the seek frame-accurate; the clips are seconds
 * long, so decoding from 0 costs nothing.
 */
function encodePoster(videoFile: string, trimSec: number, target: string): void {
	const scene = runFfmpeg([
		"-i",
		videoFile,
		"-ss",
		String(trimSec),
		"-vf",
		"select='gt(scene,0.05)',scale=1280:-2",
		"-frames:v",
		"1",
		"-fps_mode",
		"vfr",
		target
	]);
	if (scene.ok && existsSync(target) && statSync(target).size > 0) return;
	const fallback = runFfmpeg([
		"-ss",
		String(trimSec + 0.5),
		"-i",
		videoFile,
		"-frames:v",
		"1",
		"-vf",
		"scale=1280:-2",
		"-q:v",
		"3",
		target
	]);
	if (!fallback.ok || !existsSync(target)) {
		throw new Error(`poster encode failed:\n${scene.output}\n--- fallback ---\n${fallback.output}`);
	}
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
		{ encoding: "utf8" }
	);
	const output = `${result.stdout ?? ""}`;
	const codec = output.match(/codec_name=(\S+)/)?.[1] ?? "unknown";
	const width = Number(output.match(/width=(\d+)/)?.[1] ?? 0);
	const height = Number(output.match(/height=(\d+)/)?.[1] ?? 0);
	const duration = Number(output.match(/duration=([\d.]+)/)?.[1] ?? 0);
	return { codec, duration, height, width };
}

function runFfmpeg(args: string[]): FfmpegResult {
	const result = spawnSync("ffmpeg", ["-hide_banner", "-y", ...args], { encoding: "utf8" });
	const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
	if (result.error) return { ok: false, output: `${result.error.message}\n${output}` };
	// ffmpeg exits 0 on success; a filter typo or missing input lands here.
	return { ok: result.status === 0, output };
}
