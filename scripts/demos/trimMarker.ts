import type { Page } from "@playwright/test";

import { spawnSync } from "child_process";

/** Marker geometry: an opaque block pinned to the masthead's top-left corner (a zone no page type renders magenta content in). */
const MARKER = { height: 40, left: 8, top: 8, width: 40 };
/** Magenta with tolerance for the limited-range YUV round trip and VP8 blur. */
function isMarkerPixel(red: number, green: number, blue: number): boolean {
	return red >= 200 && green <= 90 && blue >= 200;
}
/** A frame counts as marker-covered when at least half its pixels match. */
const MIN_MARKER_PIXELS = (MARKER.width * MARKER.height) / 2;

/**
 * End of the marker's last visible frame, in milliseconds of recording
 * time. Decodes a crop of the raw webm and scans for the marker's magenta,
 * so the trim origin comes from the video itself. Throws when the marker
 * is missing (a silent wrong trim is the defect this replaces).
 */
export function detectTrimMarkerEndMs(rawFile: string): number {
	const probe = spawnSync(
		"ffprobe",
		[
			"-v",
			"error",
			"-select_streams",
			"v:0",
			"-show_entries",
			"stream=avg_frame_rate,r_frame_rate",
			"-of",
			"default=noprint_wrappers=1",
			rawFile
		],
		{ encoding: "utf8", windowsHide: true }
	);
	const output = probe.stdout ?? "";
	const rate =
		/avg_frame_rate=(\d+)\/(\d+)/.exec(output) ?? /r_frame_rate=(\d+)\/(\d+)/.exec(output);
	const fps = rate ? Number(rate[1]) / Number(rate[2]) : 0;
	if (!fps || !Number.isFinite(fps)) {
		throw new Error(`${rawFile}: cannot read the frame rate for trim detection`);
	}

	const frameBytes = MARKER.width * MARKER.height * 3;
	const decoded = spawnSync(
		"ffmpeg",
		[
			"-hide_banner",
			"-v",
			"error",
			"-i",
			rawFile,
			"-vf",
			`crop=${MARKER.width}:${MARKER.height}:${MARKER.left}:${MARKER.top},format=rgb24`,
			"-f",
			"rawvideo",
			"-"
		],
		{ encoding: "buffer", maxBuffer: 128 * 1024 * 1024, windowsHide: true }
	);
	if (decoded.status !== 0 || !decoded.stdout || decoded.stdout.length === 0) {
		throw new Error(`${rawFile}: marker scan failed: ${String(decoded.stderr)}`);
	}

	const frames = Math.floor(decoded.stdout.length / frameBytes);
	let lastMarkerFrame = -1;
	for (let frame = 0; frame < frames; frame++) {
		const base = frame * frameBytes;
		let matches = 0;
		for (let pixel = 0; pixel < frameBytes; pixel += 3) {
			if (
				isMarkerPixel(
					decoded.stdout[base + pixel],
					decoded.stdout[base + pixel + 1],
					decoded.stdout[base + pixel + 2]
				)
			) {
				matches++;
			}
		}
		if (matches >= MIN_MARKER_PIXELS) lastMarkerFrame = frame;
	}
	if (lastMarkerFrame < 0) {
		throw new Error(`${rawFile}: trim marker never appears in the recording`);
	}
	// The marker is gone by the frame after the last match: end of that frame.
	return ((lastMarkerFrame + 1) / fps) * 1000;
}

/** Removes the trim marker (the calm settle beat follows it). */
export async function hideTrimMarker(page: Page): Promise<void> {
	await page.evaluate(() => {
		document.getElementById("yte-demo-trim-marker")?.remove();
	});
}

/**
 * Trim marker for the recording pipeline: the runner shows this block
 * through most of the settle window and removes it just before the run
 * starts, then reads the removal back out of the recorded frames
 * ({@link detectTrimMarkerEndMs}). Wall-clock anchors (page creation,
 * settle marker) drift from the video timeline by the time-to-first-paint,
 * which used to eat the first second of every clip's opening; the frames
 * are the only clock that cannot drift.
 */
export async function showTrimMarker(page: Page): Promise<void> {
	await page.evaluate(({ height, left, top, width }) => {
		let marker = document.getElementById("yte-demo-trim-marker");
		if (!marker) {
			marker = document.createElement("div");
			marker.id = "yte-demo-trim-marker";
			document.body.appendChild(marker);
		}
		marker.style.cssText = [
			"position:fixed",
			`left:${left}px`,
			`top:${top}px`,
			`width:${width}px`,
			`height:${height}px`,
			"background:#ff00ff",
			"z-index:2147483647",
			"pointer-events:none"
		].join(";");
	}, MARKER);
}
