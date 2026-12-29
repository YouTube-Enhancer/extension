/**
 * Emits recorded demos into the website repo.
 *
 * Reads `demos/out/manifest.json` + the encoded files, validates every
 * `siteKey` against the website's feature buckets (see {@link loadReleasedKeys}),
 * assigns final filenames (the stem is the page's own `siteKey`, see {@link assignStems}),
 * copies the files into `public/feature-media/`, retires superseded
 * `<root>*` files (old featureId stems and any renamed keys), and writes
 * `src/content/feature-media.generated.ts`.
 *
 * A siteKey must land in exactly one bucket: released (the website's
 * latest-release seed) or upcoming (the website's dev-minus-release seed, or this
 * checkout's README features block when the work only exists in the working tree).
 * Unreleased features are accepted on purpose: their media ships ahead of the
 * feature page and is used when the release lands.
 *
 * Everything validates BEFORE anything is written: a siteKey in no bucket (or in
 * two) or a stale manifest must abort with the website tree untouched.
 *
 *   pnpm demos:emit                       # ../youtube-enhancer-website
 *   YTE_WEBSITE_DIR=C:/path/site pnpm demos:emit
 */
import { spawnSync } from "child_process";
import { createHash } from "crypto";
import { existsSync, rmSync } from "fs";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "fs/promises";
import { extname, join, resolve } from "path";

import type { DemoManifestEntry } from "./demos/types";

import { loadManifest, OUT_DIR } from "./demos/runScenario";

const log = (message: string) => console.log(`[emit] ${message}`);

/**
 * Frame timestamps to try for a video's poster, in order: a settled
 * beat into the clip first (the demo's pre-state), then fallbacks.
 */
const POSTER_CANDIDATES_S = [1, 2, 3, 0.5];

/**
 * signalstats floors for "this frame has content": a black frame is
 * uniformly dark in limited range (YAVG ≈ 16, YMAX ≈ 16); real content
 * has a brighter mean AND at least one bright pixel. This ffmpeg build
 * prints no YSTDDEV keys (probed), so the pair is the discriminator —
 * chosen over plain brightness because every capture ships in dark
 * mode: dark-but-populated frames are exactly the ones to keep.
 */
const POSTER_MIN_YAVG = 24;
const POSTER_MIN_YMAX = 60;

type Assignment = { entry: DemoManifestEntry; stem: string };

type WebsitePaths = {
	featuresGenerated: string;
	mediaDir: string;
	root: string;
	seedFile: string;
	upcomingGenerated: string;
};

/**
 * Final filenames (decision 8, revised after maintainer review): the
 * stem = `<featureId>-<siteKey>` so a file always names BOTH the
 * feature and the page it demos (`scrollWheelVolumeControl-when-holding-volume-modifier-key`,
 * `hideShorts-hide-on-home-feed`) — the page key alone could not say
 * which feature it belonged to (two wheel features offer a modifier
 * option), while the old featureId-only names could not say which page
 * (`playlistManagementButtons-1` vs `-2`). The prefix is skipped when it
 * would only repeat the page key: the two names are the same text once
 * case and hyphens are ignored (`hideScrollBar` / `hide-scrollbar`,
 * `...AutoPlay` / `...-autoplay`), or one side's words all appear in the
 * other (`rememberVolume` / `remember-last-volume`,
 * `copyTimestampUrlButton` / `copy-video-url-with-timestamp-button`), and
 * several demos for the SAME page number from `-1` exactly as before.
 */
function assignStems(entries: DemoManifestEntry[]): Assignment[] {
	/** Lowercase alphanumerics only, so `hideScrollBar` equals `hide-scrollbar`. */
	const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
	/** Words on camelCase and hyphen boundaries: `reversePlaylistButton` -> [reverse, playlist, button]. */
	const words = (value: string) =>
		value
			.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
			.toLowerCase()
			.match(/[a-z0-9]+/g) ?? [];
	/** Every word of `a` also appears in `b`. */
	const covers = (a: Set<string>, b: Set<string>) => [...a].every((word) => b.has(word));
	const groups = new Map<string, DemoManifestEntry[]>();
	for (const entry of entries) {
		const group = groups.get(entry.siteKey) ?? [];
		group.push(entry);
		groups.set(entry.siteKey, group);
	}
	const assignments: Assignment[] = [];
	for (const [siteKey, group] of groups) {
		const [{ featureId: feature }] = group;
		const featureWords = new Set(words(feature));
		const siteWords = new Set(words(siteKey));
		const repeats =
			norm(feature) === norm(siteKey) ||
			covers(featureWords, siteWords) ||
			covers(siteWords, featureWords);
		const base = repeats ? siteKey : `${feature}-${siteKey}`;
		// Still posters that share a page key name their subject in the clip id
		// (`deepDarkCSS-preset-<preset-slug>`): the slug becomes the stem suffix
		// (`deepDarkCSS-select-theme-<preset-slug>`), so the website can join a
		// preset option to its poster from the filename alone and the numbering
		// never depends on manifest order. Videos in a mixed group keep the
		// `-1..-N` numbering among themselves.
		let videoIndex = 0;
		group.forEach((entry, index) => {
			let stem: string;
			if (group.length === 1) {
				stem = base;
			} else if ((entry.kind ?? "video") === "still") {
				const [, slug] = entry.id.split("-preset-");
				stem = slug ? `${base}-${slug}` : `${base}-${index + 1}`;
			} else {
				videoIndex += 1;
				stem =
					videoIndex === 1 && group.some((e) => (e.kind ?? "video") === "still")
						? base
						: `${base}-${videoIndex}`;
			}
			assignments.push({ entry, stem });
		});
	}
	const seen = new Set<string>();
	for (const { stem } of assignments) {
		if (seen.has(stem)) {
			throw new Error(`duplicate media stem "${stem}" — two entries would overwrite each other`);
		}
		seen.add(stem);
	}
	return assignments;
}

/**
 * Builds the generated manifest source: every media entry keyed by siteKey,
 * srcs carrying a `?v=` content hash (see {@link versionOf}).
 *
 * Video entries also carry a poster, extracted at emit time from the
 * final mp4 ({@link ensurePoster}) — never at record time: the poster
 * must match the shipped clip, and a black frame (videoHistory's old
 * poster) is worse than none, so the pick skips dark opens. They also
 * carry `uploadDate` (the manifest's `recordedAt`, the honest record
 * date) and `duration` (probed from the final mp4), which the website
 * turns into VideoObject structured data.
 */
async function buildGeneratedSource(assignments: Assignment[]): Promise<string> {
	const byKey = new Map<string, unknown[]>();
	for (const { entry, stem } of assignments) {
		let media: Record<string, unknown>;
		if ((entry.kind ?? "video") === "still") {
			const file = stillFileOf(entry);
			if (!file || !entry.alt) throw new Error(`${entry.id}: still without a file or alt`);
			media = {
				alt: entry.alt,
				src: `/feature-media/${stem}${extname(file)}?v=${await versionOf(file)}`,
				type: "image"
			};
		} else {
			const posterFile = join(OUT_DIR, `${entry.id}-poster.jpg`);
			const mp4File = join(OUT_DIR, `${entry.id}.mp4`);
			media = {
				caption: entry.caption,
				duration: probeDurationSeconds(entry.id, mp4File),
				poster: `/feature-media/${stem}-poster.jpg?v=${await versionOf(posterFile)}`,
				src: `/feature-media/${stem}.mp4?v=${await versionOf(mp4File)}`,
				type: "video",
				uploadDate: entry.recordedAt
			};
		}
		const list = byKey.get(entry.siteKey) ?? [];
		list.push(media);
		byKey.set(entry.siteKey, list);
	}
	const sorted: Record<string, unknown[]> = {};
	for (const key of [...byKey.keys()].sort()) {
		sorted[key] = byKey.get(key) ?? [];
	}
	return `/* eslint-disable */
// This file is auto-generated by scripts/emit-demo-media.ts in the extension repo
//. Demo videos are recorded with \`pnpm demos\`; do not edit by hand.
import type { FeatureKey, FeatureMedia } from "@/content/feature-meta";

export const generatedFeatureMedia: Partial<Record<FeatureKey, FeatureMedia[]>> = ${JSON.stringify(sorted, null, 2)};
`;
}

/**
 * Extracts `<id>-poster.jpg` from the entry's final mp4 at emit time,
 * so the poster always matches the shipped clip. Picks the first
 * candidate frame with visible content; when every candidate is dark,
 * the most textured one wins rather than shipping a black screen (the
 * old record-time extractor shipped exactly that for videoHistory).
 */
function ensurePoster(mp4File: string, posterFile: string): void {
	let bestAt: null | number = null;
	let bestYavg = -Infinity;
	for (const at of POSTER_CANDIDATES_S) {
		const stats = extractPosterFrame(mp4File, posterFile, at);
		if (stats === null) continue;
		if (stats.yavg >= POSTER_MIN_YAVG && stats.ymax >= POSTER_MIN_YMAX) return;
		if (stats.yavg > bestYavg) {
			bestYavg = stats.yavg;
			bestAt = at;
		}
	}
	if (bestAt === null) throw new Error(`poster extraction failed for ${mp4File}`);
	// Everything tried was dark: re-extract the brightest candidate.
	extractPosterFrame(mp4File, posterFile, bestAt);
}

/**
 * One extraction attempt: writes the frame at `at` seconds into
 * `posterFile` and returns its signalstats YAVG/YMAX, or null when
 * ffmpeg produced no frame (timestamp past the clip's end) or the
 * stats were unreadable. The stats ride stderr (`metadata=print`
 * without `file=`) because a Windows path's drive colon breaks ffmpeg's
 * filter-option parsing. JPEG quality is q:v 6: these posters are the
 * homepage's LCP image on desktop, and UI screenshots compress 3-4x
 * smaller than q:v 3 with no visible difference at display size.
 * The scale ceiling is 960 wide to match the website's optimized
 * poster size, so an emit cannot overwrite the shipped 960w
 * posters with 1280w extractions; the frame still comes from
 * the shipped clip itself.
 */
function extractPosterFrame(
	mp4File: string,
	posterFile: string,
	at: number
): null | { yavg: number; ymax: number } {
	rmSync(posterFile, { force: true });
	const result = spawnSync(
		"ffmpeg",
		[
			"-hide_banner",
			"-y",
			"-loglevel",
			"info",
			"-ss",
			String(at),
			"-i",
			mp4File,
			"-frames:v",
			"1",
			"-vf",
			"scale=960:-2,signalstats,metadata=print",
			"-q:v",
			"6",
			posterFile
		],
		{ encoding: "utf8", windowsHide: true }
	);
	if (result.status !== 0 || !existsSync(posterFile)) return null;
	const stderr = result.stderr ?? "";
	const [, yavgText = ""] = /lavfi\.signalstats\.YAVG=([\d.]+)/.exec(stderr) ?? [];
	const [, ymaxText = ""] = /lavfi\.signalstats\.YMAX=(\d+)/.exec(stderr) ?? [];
	const yavg = Number.parseFloat(yavgText);
	const ymax = Number.parseInt(ymaxText, 10);
	return Number.isFinite(yavg) && Number.isFinite(ymax) ? { yavg, ymax } : null;
}

/**
 * Every key the website's CURRENT media seed carries (the file this emit is
 * about to overwrite), or null when there is no seed yet. Top-level keys only:
 * the file is `JSON.stringify(sorted, null, 2)`, so seed keys sit at exactly
 * two spaces of indent (deeper keys belong to a media object).
 */
async function loadPreviousSeedKeys(seedFile: string): Promise<null | Set<string>> {
	let source: string;
	try {
		source = await readFile(seedFile, "utf8");
	} catch {
		return null;
	}
	const keys = new Set<string>();
	for (const match of source.matchAll(/^ {2}"([^"]+)":\s*\[/gm)) keys.add(match[1]);
	return keys;
}

/** Every `key` the website's released list carries: features.generated.ts, generated from the extension's `main` README (the latest release). */
async function loadReleasedKeys(featuresGenerated: string): Promise<Set<string>> {
	const source = await readFile(featuresGenerated, "utf8");
	const keys = new Set<string>();
	for (const match of source.matchAll(/"key":\s*"([^"]+)"/g)) keys.add(match[1]);
	if (keys.size === 0) throw new Error(`no feature keys parsed from ${featuresGenerated}`);
	return keys;
}

/** Every `slug` the website's upcoming list carries: upcoming.generated.ts, generated from `dev` minus the release (settings included). */
async function loadUpcomingKeys(upcomingGenerated: string): Promise<Set<string>> {
	const source = await readFile(upcomingGenerated, "utf8");
	const keys = new Set<string>();
	for (const match of source.matchAll(/"slug":\s*"([^"]+)"/g)) keys.add(match[1]);
	return keys;
}

/** The extension README's generated features block markers; START matches by prefix so a reworded trailing description cannot break the read. */
const README_START = "<!-- YOUTUBE-ENHANCER-FEATURES-LIST:START";
const README_END = "<!-- YOUTUBE-ENHANCER-FEATURES-LIST:END -->";

/**
 * Every feature and setting this checkout's README features block declares, keyed the way the
 * website keys them (slugified item name, duplicate names suffixed in document order). This is
 * what lets a demo recorded for a feature that exists only in the working tree validate instead
 * of blocking the emit. Returns null when the block cannot be read, so the caller warns and
 * falls back to the website's seeds rather than failing an otherwise valid emit.
 */
async function loadWorkingTreeKeys(readmePath: string): Promise<null | Set<string>> {
	/** Mirrors the website's slugify (featurePipeline.ts) so a working-tree key compares equal to the generated one. */
	const slugify = (name: string): string =>
		name
			.normalize("NFKD")
			// Strip the combining marks NFKD leaves behind, so "café" slugifies to "cafe".
			.replace(/[̀-ͯ]/g, "")
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "");

	let readme: string;
	try {
		readme = await readFile(readmePath, "utf8");
	} catch {
		return null;
	}
	const start = readme.indexOf(README_START);
	const end = readme.indexOf(README_END);
	if (start === -1 || end === -1 || end < start) return null;
	const keys = new Set<string>();
	const occurrences = new Map<string, number>();
	for (const line of readme.slice(start, end).split(/\r?\n/)) {
		const match = /^- \*\*(.+?)\*\*/.exec(line);
		if (!match) continue;
		// Same cleanup the website applies before slugifying: drop the upstream
		// translation-gap flag so it cannot leak into the key.
		const name = match[1].replace(/\s*⚠️\s*\[[^\]]*\]\s*$/, "").trim();
		const base = slugify(name) || "feature";
		const seen = (occurrences.get(base) ?? 0) + 1;
		occurrences.set(base, seen);
		keys.add(seen > 1 ? `${base}-${seen}` : base);
	}
	return keys.size > 0 ? keys : null;
}

async function main(): Promise<void> {
	const allowDroppedKeys = parseAllowDroppedKeys(process.argv.slice(2));
	const manifest = await loadManifest();
	if (manifest.entries.length === 0) {
		throw new Error("manifest is empty — record first (pnpm demos); never emit an empty manifest");
	}
	const paths = resolveWebsiteDir();
	const releasedKeys = await loadReleasedKeys(paths.featuresGenerated);
	const upcomingKeys = await loadUpcomingKeys(paths.upcomingGenerated);
	const workingTreeKeys = await loadWorkingTreeKeys(join(process.cwd(), "README.md"));
	if (workingTreeKeys === null) {
		log(
			"warning: could not read this checkout's README features block; validating against the website's seeds only"
		);
	}

	// ---- validate everything before touching the website tree ----
	// Every siteKey must land in exactly one bucket. "released" is the website's
	// latest-release seed; "upcoming" is the website's dev-minus-release seed, or
	// this checkout's README features block for work that is not pushed yet.
	// Unreleased keys are expected here: their media ships ahead of the feature
	// page and is used when the release lands.
	const bucketOf = (siteKey: string) => {
		const released = releasedKeys.has(siteKey);
		const upcoming =
			upcomingKeys.has(siteKey) || (!released && (workingTreeKeys?.has(siteKey) ?? false));
		if (released && upcoming) return "contested";
		if (released) return "released";
		return upcoming ? "upcoming" : "none";
	};
	const siteKeys = [...new Set(manifest.entries.map((entry) => entry.siteKey))];
	const contested = siteKeys.filter((siteKey) => bucketOf(siteKey) === "contested");
	if (contested.length > 0) {
		throw new Error(
			`siteKeys claimed by both the released and upcoming buckets (the website's seeds disagree; run \`pnpm generate:features\` there): ${contested.join(", ")}`
		);
	}
	const unknownKeys = siteKeys.filter((siteKey) => bucketOf(siteKey) === "none");
	if (unknownKeys.length > 0) {
		const unknown = manifest.entries.filter((entry) => unknownKeys.includes(entry.siteKey));
		throw new Error(
			`siteKeys in no bucket (absent from features.generated.ts, upcoming.generated.ts and this checkout's README features block): ${unknown
				.map((entry) => `${entry.id} -> "${entry.siteKey}"`)
				.join(", ")} - the README label (and key) changed; renaming media is a maintainer decision`
		);
	}
	const { length: releasedCount } = siteKeys.filter((siteKey) => bucketOf(siteKey) === "released");
	log(
		`validated ${siteKeys.length} siteKeys (${releasedCount} released, ${siteKeys.length - releasedCount} upcoming)`
	);
	const assignments = assignStems(manifest.entries);
	const noAlt = assignments.filter(
		({ entry }) => (entry.kind ?? "video") === "still" && !entry.alt
	);
	if (noAlt.length > 0) {
		throw new Error(
			`still entries without alt text (the site's image media requires it): ${noAlt
				.map(({ entry }) => entry.id)
				.join(", ")}`
		);
	}
	const missing: string[] = [];
	for (const { entry, stem } of assignments) {
		if ((entry.kind ?? "video") === "still") {
			if (!stillFileOf(entry)) missing.push(`${stem}.png|jpg (from ${entry.id}.still.*)`);
			continue;
		}
		if (!existsSync(join(OUT_DIR, `${entry.id}.mp4`)))
			missing.push(`${stem}.mp4 (from ${entry.id}.mp4)`);
	}
	if (missing.length > 0) {
		throw new Error(
			`encoded files missing (stale manifest — re-record or re-encode):\n${missing.join("\n")}`
		);
	}

	// Guard: any key that is still live in the website's CURRENT seed (the file
	// about to be overwritten) and still a real feature page (released or
	// upcoming) must appear in this run's assignments, or the emit silently
	// drops live media (the incident: an incomplete demos/out manifest in the
	// emitting checkout lost 4 live keys). Keys that left features.generated.ts /
	// upcoming.generated.ts are removals or renames and pass through.
	// `--allow-dropped-keys` names renamed keys to drop deliberately before
	// the release lands (the old slug is still released-live until then);
	// any dropped key not named still refuses, and naming a key that is not
	// being dropped refuses too (typo protection).
	const previousSeedKeys = await loadPreviousSeedKeys(paths.seedFile);
	if (previousSeedKeys !== null) {
		const assignmentKeys = new Set(assignments.map(({ entry }) => entry.siteKey));
		const liveKeys = [...previousSeedKeys].filter(
			(key) => releasedKeys.has(key) || upcomingKeys.has(key)
		);
		const dropped = liveKeys.filter((key) => !assignmentKeys.has(key));
		const unexpected = dropped.filter((key) => !allowDroppedKeys.has(key));
		if (unexpected.length > 0) {
			throw new Error(
				`live media keys absent from this run's assignments: ${unexpected.join(", ")} — incomplete demos/out manifest in this checkout (record the missing clips, or merge the full manifest into demos/out before emitting)`
			);
		}
		const staleAllow = [...allowDroppedKeys].filter((key) => !dropped.includes(key));
		if (staleAllow.length > 0) {
			throw new Error(
				`--allow-dropped-keys names keys that are not being dropped: ${staleAllow.join(", ")} (typo, or the rename already landed in the website seeds)`
			);
		}
		if (dropped.length > 0) {
			log(
				`intentionally dropping renamed live keys via --allow-dropped-keys: ${dropped.join(", ")}`
			);
		}
		log(
			`previous seed ${previousSeedKeys.size} keys, assignments ${assignmentKeys.size} keys, all ${liveKeys.length} live keys covered`
		);
	}

	// ---- write ----
	await mkdir(paths.mediaDir, { recursive: true });
	const expected = new Set<string>();
	for (const { entry, stem } of assignments) {
		if ((entry.kind ?? "video") === "still") {
			const source = stillFileOf(entry);
			if (!source) continue; // unreachable: validated as missing above
			const stillTarget = `${stem}${extname(source)}`;
			await copyFile(source, join(paths.mediaDir, stillTarget));
			expected.add(stillTarget);
			log(`copied ${stillTarget}`);
			continue;
		}
		const mp4Target = `${stem}.mp4`;
		const mp4Source = join(OUT_DIR, `${entry.id}.mp4`);
		await copyFile(mp4Source, join(paths.mediaDir, mp4Target));
		expected.add(mp4Target);
		log(`copied ${mp4Target}`);
		// Poster: extracted from THIS mp4 on every emit, so it can never go
		// stale against a re-recorded clip.
		const posterFile = join(OUT_DIR, `${entry.id}-poster.jpg`);
		ensurePoster(mp4Source, posterFile);
		const posterTarget = `${stem}-poster.jpg`;
		await copyFile(posterFile, join(paths.mediaDir, posterTarget));
		expected.add(posterTarget);
		log(`copied ${posterTarget}`);
	}

	// Retire files this emit supersedes: every stale root (the old
	// featureId stems from decision8's first cut, plus each page key in
	// case a siteKey itself is ever renamed), plus any SVG a future
	// emitter might have shipped.
	const staleRoots = new Set(assignments.flatMap(({ entry }) => [entry.featureId, entry.siteKey]));
	const retired: string[] = [];
	for (const file of await readdir(paths.mediaDir)) {
		if (expected.has(file)) continue;
		if ([...staleRoots].some((root) => supersededPattern(root).test(file))) {
			await rm(join(paths.mediaDir, file));
			retired.push(file);
		}
	}
	if (retired.length > 0) log(`retired superseded files: ${retired.join(", ")}`);

	await writeFile(paths.seedFile, await buildGeneratedSource(assignments), "utf8");
	log(`wrote ${paths.seedFile} (${assignments.length} media entries)`);
	log("emit complete — website changes are ready for review with git status");
}

/**
 * Parses `--allow-dropped-keys <key,key>` (repeatable): live media keys the
 * operator confirms are intentional renames (see the guard in `main`).
 * Anything else is refused so a typo cannot silently widen the exception.
 */
function parseAllowDroppedKeys(args: string[]): Set<string> {
	const keys = new Set<string>();
	let expectingValue = false;
	for (const arg of args) {
		if (expectingValue) {
			if (arg.startsWith("--")) {
				throw new Error("--allow-dropped-keys needs a comma-separated key list");
			}
			for (const key of arg.split(",").map((part) => part.trim())) {
				if (key) keys.add(key);
			}
			expectingValue = false;
		} else if (arg === "--allow-dropped-keys") {
			expectingValue = true;
		} else if (arg !== "--") {
			throw new Error(`unknown emit argument "${arg}" (only --allow-dropped-keys is supported)`);
		}
	}
	if (expectingValue) {
		throw new Error("--allow-dropped-keys needs a comma-separated key list");
	}
	return keys;
}

/**
 * Duration in seconds of the final mp4, rounded to 2 decimals for
 * stable output. Mirrors the ffprobe invocation in `demos/encode.ts`
 * (`probe`), narrowed to `format=duration`. Fails loud with the entry
 * id: a silent 0 would poison the website's VideoObject output.
 */
function probeDurationSeconds(entryId: string, mp4File: string): number {
	const result = spawnSync(
		"ffprobe",
		[
			"-v",
			"error",
			"-show_entries",
			"format=duration",
			"-of",
			"default=noprint_wrappers=1:nokey=1",
			mp4File
		],
		{ encoding: "utf8", windowsHide: true }
	);
	if (result.error || result.status !== 0) {
		throw new Error(
			`${entryId}: ffprobe duration failed for ${mp4File}: ${result.error?.message ?? result.stderr ?? `exit ${result.status}`}`
		);
	}
	const duration = Number.parseFloat((result.stdout ?? "").trim());
	const rounded = Math.round(duration * 100) / 100;
	if (!Number.isFinite(duration) || duration <= 0 || rounded <= 0) {
		throw new Error(
			`${entryId}: ffprobe duration unreadable for ${mp4File}: "${result.stdout ?? ""}"`
		);
	}
	return rounded;
}

/** Resolves and sanity-checks the target website checkout before any write. */
function resolveWebsiteDir(): WebsitePaths {
	const root = resolve(
		process.env.YTE_WEBSITE_DIR ?? join(process.cwd(), "..", "youtube-enhancer-website")
	);
	const featuresGenerated = join(root, "src", "content", "features.generated.ts");
	const upcomingGenerated = join(root, "src", "content", "upcoming.generated.ts");
	if (!existsSync(join(root, "package.json")) || !existsSync(join(root, "src", "content"))) {
		throw new Error(
			`YTE_WEBSITE_DIR does not look like the website repo: ${root} (missing package.json or src/content)`
		);
	}
	if (!existsSync(featuresGenerated)) {
		throw new Error(`cannot validate site keys: ${featuresGenerated} is missing`);
	}
	if (!existsSync(upcomingGenerated)) {
		throw new Error(
			`cannot validate site keys: ${upcomingGenerated} is missing (run \`pnpm generate:features\` in the website repo)`
		);
	}
	return {
		featuresGenerated,
		mediaDir: join(root, "public", "feature-media"),
		root,
		seedFile: join(root, "src", "content", "feature-media.generated.ts"),
		upcomingGenerated
	};
}

/** Existing encoded still for an entry (`<id>.still.png`, JPEG fallback), or null. */
function stillFileOf(entry: DemoManifestEntry): null | string {
	const png = join(OUT_DIR, `${entry.id}.still.png`);
	if (existsSync(png)) return png;
	const jpg = join(OUT_DIR, `${entry.id}.still.jpg`);
	return existsSync(jpg) ? jpg : null;
}

/** Any generated media file under a stale root: `<root>.mp4`, `<root>-3.mp4`, `<root>-poster.jpg`, `<root>-<old siteKey>.mp4`, … for one stale root. Files this emit just wrote are exempt at the call site (the `expected` set), so a broad match cannot eat a renamed stem. Static assets (the screenshot page's manual SVG) are NOT swept: they are not generated media. */
function supersededPattern(featureId: string): RegExp {
	const escaped = featureId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(`^${escaped}.*\\.(?:mp4|jpg|png)$`);
}

/**
 * Content hash for a `?v=` URL query: the site
 * serves `/feature-media/*` with `max-age=31536000, immutable`, so an
 * in-place re-record is invisible to any browser that saw the old bytes.
 * The URL must change exactly when the content changes — that keeps the
 * hard cache honest instead of fighting it.
 */
async function versionOf(file: string): Promise<string> {
	return createHash("sha256")
		.update(await readFile(file))
		.digest("hex")
		.slice(0, 8);
}

main().catch((error) => {
	console.error("[emit] FAILED:", error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
