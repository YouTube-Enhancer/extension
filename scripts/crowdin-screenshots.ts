/**
 * Captures context screenshots of the extension UI and uploads them to Crowdin with per-string
 * region tags, so translators see each string where it appears (options sections, the feature
 * menu, player button tooltips).
 *
 * Requires a test-capable dev build (checked and rebuilt like the E2E suite does) and
 * CROWDIN_TOKEN in the environment or .env, with project.screenshot read/write scope.
 *
 *   pnpm crowdin:screenshots              capture, report, upload
 *   pnpm crowdin:screenshots -- --dry-run capture and report only; PNGs land in playwright-screenshots/
 *   pnpm crowdin:screenshots -- --list    list the project's existing screenshots and exit (read-only)
 *   pnpm crowdin:screenshots -- --probe   one screenshot through upload/tag/delete as a write check
 *   PLAYWRIGHT_HEADED=1 ...               open a visible window (default runs headless)
 */

import type { BrowserContext, Page } from "@playwright/test";

import { config } from "dotenv";
import { mkdir, readdir, readFile, rm, writeFile } from "fs/promises";
import { join } from "path";
import { cwd } from "process";

import { setOption } from "@/src/utils/_tests/features";
import { navigateToPageType } from "@/src/utils/_tests/navigation";
import { ensureTestCapableDist } from "@/tests/globalSetup";
import { createExtensionContext, getExtensionOrigin } from "@/tests/harness/context";
import { watchContextExtensionErrors } from "@/tests/harness/errors";

import { CROWDIN_PROJECT_ID, CrowdinClient, type ScreenshotTag } from "./crowdin/api";
import {
	type Capture,
	captureActionsRow,
	captureClipboardCopy,
	captureFeatureMenu,
	captureFilenameStates,
	captureHoverTooltips,
	captureOptionsInteractions,
	captureOptionsPage,
	capturePlayerButtons,
	capturePlaylistPage,
	capturePopupFooter,
	captureResumePrompt,
	captureSelectOptions,
	captureSpeedLimits,
	captureTitleBubbles,
	captureToggledButtons,
	captureVariedPlacements,
	enableAllFeatures,
	restoreStickies
} from "./crowdin/capture";
import { GAP_FILLERS } from "./crowdin/gapFillers";
import { buildMatchIndex, flattenLocale, type Rect } from "./crowdin/matching";

config();

const log = (message: string) => console.log(`[crowdin] ${message}`);
const OUT_DIR = join(cwd(), "playwright-screenshots");

/**
 * Hover-tooltip images exist so copy with no photographable text still gets one; when the
 * string already shows as visible text in a section capture, the hover image duplicates it
 * and goes.
 */
function dropFallbackCaptures(captures: Capture[]): void {
	const realTextKeys = new Set<string>();
	for (const capture of captures) {
		if (capture.fallback) continue;
		for (const tag of capture.tags) {
			if (tag.kind === "text") realTextKeys.add(tag.key);
		}
	}
	const droppedNames: string[] = [];
	const kept = captures.filter((capture) => {
		// Every key must already show as visible text elsewhere: one co-tag with real
		// text (an embedded fragment such as the "Preferred audio language" label inside
		// a conflict sentence) must not destroy the image that carries another key's
		// only text tag - that is how the template and conflict strings lost theirs.
		const drop = capture.fallback && capture.tags.every((tag) => realTextKeys.has(tag.key));
		if (drop) droppedNames.push(capture.name);
		return !drop;
	});
	const dropped = captures.length - kept.length;
	if (dropped > 0) {
		captures.splice(0, captures.length, ...kept);
		log(
			`dropped ${dropped} hover image(s) whose string is already shown as visible text: ${droppedNames.slice(0, 6).join(" | ")}${droppedNames.length > 6 ? " | ..." : ""}`
		);
	}
}

/**
 * Attribute tags point at the control the copy belongs to, not at rendered words. Drop
 * them for any string that is highlighted as visible text somewhere in the run, so it
 * does not also carry a box over an icon or a row whose words read something else;
 * strings whose text never render on screen keep the control position as their context.
 */
function dropRedundantControlTags(captures: Capture[]): void {
	const visibleKeys = new Set<string>();
	for (const capture of captures) {
		for (const tag of capture.tags) {
			if (tag.kind === "text") visibleKeys.add(tag.key);
		}
	}
	let dropped = 0;
	const locationOnly = new Set<string>();
	for (const capture of captures) {
		capture.tags = capture.tags.filter((tag) => {
			if (tag.kind === "text") return true;
			if (!visibleKeys.has(tag.key)) {
				locationOnly.add(tag.key);
				return true;
			}
			dropped++;
			return false;
		});
	}
	if (dropped > 0) {
		log(
			`dropped ${dropped} control-only tag(s) whose string is already highlighted as visible text`
		);
	}
	if (locationOnly.size > 0) {
		log(`${locationOnly.size} string(s) still carried by control position alone:`);
		for (const key of [...locationOnly].sort()) console.log(`  ${key}`);
	}
}

/** Read-only pre-flight: what is already on the project, before any capture runs. */
async function listExisting(client: CrowdinClient): Promise<void> {
	const screenshots = await client.listScreenshots();
	log(`${screenshots.size} screenshot(s) on project ${CROWDIN_PROJECT_ID}:`);
	for (const [name, id] of screenshots) console.log(`  ${id}  ${name}`);
	const strings = await client.listStrings();
	log(`${strings.length} source string(s) on the project`);
}

/**
 * The historical PNGs that cover strings the automated capture cannot reach, shaped as
 * captures ready to upload (identifier-matched, so no text scanning).
 */
async function loadGapFillers(): Promise<Capture[]> {
	const base = join(cwd(), "assets", "translation context screenshots");
	const out: Capture[] = [];
	for (const filler of GAP_FILLERS) {
		const png = await readFile(join(base, filler.file)).catch(() => null);
		if (!png) {
			log(`warning: gap-filler ${filler.file} missing; skipping ${filler.key}`);
			continue;
		}
		out.push({
			name: filler.name,
			png,
			tags: [{ key: filler.key, kind: "text", rect: filler.rect }],
			unmatched: []
		});
	}
	return out;
}

async function main(): Promise<void> {
	const dryRun = process.argv.includes("--dry-run");
	const listOnly = process.argv.includes("--list");
	const token = process.env.CROWDIN_TOKEN ?? "";
	if ((listOnly || !dryRun) && !token) {
		console.error(
			"[crowdin] CROWDIN_TOKEN is not set (environment or .env); pass --dry-run to capture without uploading"
		);
		process.exitCode = 1;
		return;
	}
	if (listOnly) {
		await listExisting(new CrowdinClient(token));
		return;
	}
	if (process.argv.includes("--probe")) {
		await probeUpload(new CrowdinClient(token));
		return;
	}

	ensureTestCapableDist();

	const localeFile = await readFile(join(cwd(), "public", "locales", "en-US.json"), "utf8");
	const locale = flattenLocale(JSON.parse(localeFile));
	const index = buildMatchIndex(locale);
	log(`${locale.size} locale string(s) loaded`);

	const { context, userDataDir } = await createExtensionContext("chromium");
	// Resolved while the install-opened options page still exists, so it never falls back to
	// navigating a page that already holds capture state.
	const origin = await getExtensionOrigin(context);
	const extensionErrors = watchContextExtensionErrors(context);
	const captures: Capture[] = [];
	// Hover-tooltip captures dedupe across the defaults and all-on states.
	const hoverSeen = new Set<string>();
	// Each pass is isolated: a closed tab or a thrown action degrades to a warning and the
	// report still prints, instead of one failure taking the whole run down with it.
	const pass = async (name: string, fn: () => Promise<Capture[]>) => {
		try {
			captures.push(...(await fn()));
		} catch (error) {
			log(
				`warning: ${name} pass failed (${error instanceof Error ? error.message : String(error)}); continuing`
			);
		}
	};
	try {
		for (const page of context.pages()) {
			if (page.url().startsWith("chrome-extension://")) await page.close().catch(() => {});
		}
		const watchPage = await context.newPage();
		await navigateToPageType(watchPage, "watch");
		// Play muted from the start so watch history accrues; the resume-prompt pass later
		// reloads this page and depends on there being an entry to resume.
		await watchPage.evaluate(() =>
			document
				.querySelector("video")
				?.play()
				.catch(() => {})
		);
		// The only settings gated on a non-enabled value: reveals deepDarkCSS's Custom children
		// on the options page, captured at defaults right after this.
		await setOption(watchPage, "deepDarkCSS.preset", "Custom");

		log("capturing the options page (defaults)...");
		const optionsPage = await openOptionsPage(context, origin);
		// The screenshots ship dark; the product itself keeps following the OS color scheme.
		await optionsPage.emulateMedia({ colorScheme: "dark" });
		await optionsPage.bringToFront();
		await pass("options defaults", () => captureOptionsPage(optionsPage, index, "defaults"));
		await pass("hover tooltips (defaults)", () =>
			captureHoverTooltips(optionsPage, index, hoverSeen)
		);

		await watchPage.bringToFront();
		log("enabling all features...");
		await pass("enable all", async () => {
			await enableAllFeatures(watchPage);
			return [];
		});

		log("capturing the options page (all features on)...");
		await optionsPage.bringToFront();
		await pass("options all on", () => captureOptionsPage(optionsPage, index, "all on"));
		await pass("hover tooltips (all on)", () =>
			captureHoverTooltips(optionsPage, index, hoverSeen)
		);
		await pass("select options", () => captureSelectOptions(optionsPage, index));

		await watchPage.bringToFront();
		log("capturing the feature menu...");
		await pass("feature menu", () => captureFeatureMenu(watchPage, index));

		log("varying two button placements...");
		await pass("varied placements", () =>
			captureVariedPlacements(watchPage, optionsPage, index, hoverSeen)
		);

		await watchPage.bringToFront();
		log("capturing player button tooltips...");
		await pass("player buttons", () => capturePlayerButtons(watchPage, index));

		log("capturing toggled button states...");
		await pass("toggled buttons", () => captureToggledButtons(watchPage, index));

		log("capturing the watch actions row...");
		await pass("actions row", () => captureActionsRow(watchPage, index, hoverSeen));

		log("capturing the speed-limit tooltips...");
		await pass("speed limits", () => captureSpeedLimits(watchPage, index));

		log("capturing the clipboard-copy announcement...");
		await pass("clipboard copy", () => captureClipboardCopy(watchPage, index));

		log("capturing the save-type reason and filename error...");
		await pass("filename states", () =>
			captureFilenameStates(optionsPage, watchPage, index, hoverSeen)
		);

		log("capturing the resume prompt...");
		await pass("resume prompt", () => captureResumePrompt(watchPage, index));
		// After the resume reload: the watch actions row's buttons and the prompt's close
		// button still carry native titles the hook never migrates on this page.
		await pass("watch tooltips", () => captureTitleBubbles(watchPage, index, hoverSeen));

		log("capturing the playlist page...");
		await pass("playlist page", () => capturePlaylistPage(watchPage, index, hoverSeen));
		await pass("playlist tooltips", () => captureTitleBubbles(watchPage, index, hoverSeen));

		log("capturing the popup footer...");
		await pass("popup footer", () => capturePopupFooter(context, origin, index));

		// Last: the flows below reset and clear the config every earlier pass depends on, and
		// they need the sticky bars back - the section passes hid them.
		await restoreStickies(optionsPage).catch(() => {});
		await optionsPage.bringToFront();
		log("capturing import/export/reset/clear results...");
		await pass("options interactions", () => captureOptionsInteractions(optionsPage, index));
	} finally {
		await context.close().catch(() => {});
		await rm(userDataDir, { force: true, recursive: true });
	}

	dropFallbackCaptures(captures);
	dropRedundantControlTags(captures);
	await savePngs(captures);
	printReport(captures, locale);

	if (dryRun) {
		log("dry run: nothing uploaded");
	} else if (captures.length > 0) {
		log("uploading to Crowdin...");
		const fillers = await loadGapFillers();
		log(`${fillers.length} gap-filler screenshot(s) accompany the captures`);
		await uploadCaptures(new CrowdinClient(token), [...captures, ...fillers], locale);
		log("upload complete");
	}

	if (extensionErrors.length > 0) {
		log(`warning: the extension raised ${extensionErrors.length} uncaught error(s):`);
		for (const error of extensionErrors.slice(0, 3)) console.error(`${error}\n---`);
	}
}

async function openOptionsPage(context: BrowserContext, origin: string): Promise<Page> {
	const existing = context.pages().find((page) => {
		const url = page.url();
		return url.startsWith(origin) && url.includes("/src/pages/options/index.html");
	});
	if (existing) {
		await existing.waitForLoadState("domcontentloaded");
		return existing;
	}
	const page = await context.newPage();
	await page.goto(`${origin}/src/pages/options/index.html`, { waitUntil: "domcontentloaded" });
	return page;
}

/** Natural pixel size of a PNG, read from its IHDR header. */
function pngSize(png: Buffer): { height: number; width: number } {
	// 8-byte signature, chunk length (4), "IHDR" (4), then width and height big-endian.
	return { height: png.readUInt32BE(20), width: png.readUInt32BE(16) };
}

function printReport(captures: Capture[], locale: Map<string, string>): void {
	const tagged = new Set<string>();
	for (const capture of captures) {
		for (const { key } of capture.tags) tagged.add(key);
	}
	console.log("");
	const covered = tagged.size + GAP_FILLERS.length;
	log(
		`${captures.length} screenshot(s); ${covered}/${locale.size} string(s) covered (${tagged.size} captured, ${GAP_FILLERS.length} gap-filled)`
	);
	const neverTagged = new Map<string, string[]>();
	const fillerKeys = new Set(GAP_FILLERS.map((filler) => filler.key));
	for (const key of locale.keys()) {
		if (tagged.has(key) || fillerKeys.has(key)) continue;
		const group = key.split(".").slice(0, 2).join(".");
		const keys = neverTagged.get(group) ?? [];
		keys.push(key);
		neverTagged.set(group, keys);
	}
	if (neverTagged.size > 0) {
		log("never-tagged strings by group:");
		for (const [group, keys] of [...neverTagged].sort()) {
			console.log(`  ${group} (${keys.length}):`);
			for (const key of keys) console.log(`    ${key}`);
		}
	}
	const unmatched = [...new Set(captures.flatMap((capture) => capture.unmatched))].sort();
	if (unmatched.length > 0) {
		log(`visible texts with no locale match (${unmatched.length}):`);
		for (const text of unmatched.slice(0, 40)) console.log(`  "${text}"`);
		if (unmatched.length > 40) console.log(`  ... and ${unmatched.length - 40} more`);
	}
	console.log("");
}

/**
 * End-to-end write probe: one PNG through upload, register, tag and delete, then verify the
 * project is empty again. Validates every write endpoint the real run uses, in seconds.
 */
async function probeUpload(client: CrowdinClient): Promise<void> {
	const names = await readdir(OUT_DIR).catch(() => [] as string[]);
	const pngName = names.find((n) => n.endsWith(".png"));
	if (!pngName) {
		log(`no PNG in ${OUT_DIR} to probe with; run a capture first`);
		process.exitCode = 1;
		return;
	}
	const png = await readFile(join(OUT_DIR, pngName));
	const uploaded = await client.uploadScreenshot("crowdin-upload-probe", png);
	log(`upload + register ok (screenshot id ${uploaded.id}, ${uploaded.width}x${uploaded.height})`);
	const strings = await client.listStrings();
	await client.addTags(uploaded.id, [
		{ position: { height: 10, width: 10, x: 0, y: 0 }, stringId: strings[0].id }
	]);
	log(`tag ok (on string "${strings[0].identifier}")`);
	const before = await client.listScreenshots();
	await client.deleteScreenshot(uploaded.id);
	const after = await client.listScreenshots();
	log(
		`delete ok: project went ${before.size} -> ${after.size} screenshot(s); probe left nothing behind`
	);
}

async function savePngs(captures: Capture[]): Promise<void> {
	await rm(OUT_DIR, { force: true, recursive: true });
	await mkdir(OUT_DIR, { recursive: true });
	for (const capture of captures) {
		await writeFile(join(OUT_DIR, `${slug(capture.name)}.png`), capture.png);
	}
	log(`${captures.length} PNG(s) saved to ${OUT_DIR}`);
}

function slug(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

/**
 * Maps a rect from the natural PNG into the size Crowdin stored: it scales screenshots
 * down to its own cap and validates tag positions against the stored size, so positions
 * must live in that space. Clamps to the image and returns null for a rect that lies
 * entirely outside it (its pixels are not in the picture, so the tag would point at
 * nothing).
 */
function toStoredRect(
	rect: Rect,
	scaleX: number,
	scaleY: number,
	maxWidth: number,
	maxHeight: number
): null | Rect {
	const x = rect.x * scaleX;
	const y = rect.y * scaleY;
	const x2 = Math.min(x + rect.width * scaleX, maxWidth);
	const y2 = Math.min(y + rect.height * scaleY, maxHeight);
	const x1 = Math.max(x, 0);
	const y1 = Math.max(y, 0);
	if (x2 - x1 < 1 || y2 - y1 < 1) return null;
	return {
		height: Math.round(y2 - y1),
		width: Math.round(x2 - x1),
		x: Math.round(x1),
		y: Math.round(y1)
	};
}

/**
 * Wipes the project's screenshots, then uploads ours and tags their regions. The wipe is
 * unconditional: same-name replacement would only protect our own re-runs, while older
 * manually uploaded screenshots under different names would keep their stale tags next to
 * ours (the historical set stays in assets/). Keys are matched by Crowdin string identifier
 * (the JSON dotted path) first, falling back to the source text for any string the project
 * has not seen under that identifier yet.
 */
async function uploadCaptures(
	client: CrowdinClient,
	captures: Capture[],
	locale: Map<string, string>
): Promise<void> {
	const strings = await client.listStrings();
	const byIdentifier = new Map(strings.map((entry) => [entry.identifier, entry.id]));
	const byText = new Map<string, number[]>();
	for (const entry of strings) {
		const ids = byText.get(entry.text) ?? [];
		ids.push(entry.id);
		byText.set(entry.text, ids);
	}
	const existing = await client.listScreenshots();
	if (existing.size > 0) {
		log(`deleting ${existing.size} existing screenshot(s)...`);
		for (const id of existing.values()) await client.deleteScreenshot(id);
	}
	let textFallbacks = 0;
	let failed = 0;
	for (const capture of captures) {
		// One capture failing (a rejected name, an unexpected 400) must not abandon the
		// rest of the run; a re-run replaces whatever is missing.
		try {
			const uploaded = await client.uploadScreenshot(capture.name, capture.png);
			const natural = pngSize(capture.png);
			const scaleX = uploaded.width / natural.width;
			const scaleY = uploaded.height / natural.height;
			const tags: ScreenshotTag[] = [];
			const missing = new Set<string>();
			let outside = 0;
			for (const { key, rect } of capture.tags) {
				let stringId = byIdentifier.get(key);
				if (stringId === undefined) {
					const value = locale.get(key);
					const fallback = value ? byText.get(value) : undefined;
					if (fallback && fallback.length > 0) {
						[stringId] = fallback;
						textFallbacks++;
					}
				}
				if (stringId === undefined) {
					missing.add(key);
					continue;
				}
				const stored = toStoredRect(rect, scaleX, scaleY, uploaded.width, uploaded.height);
				if (!stored) {
					outside++;
					continue;
				}
				tags.push({ position: stored, stringId });
			}
			await client.addTags(uploaded.id, tags);
			log(`uploaded "${capture.name}" (${tags.length} tag(s))`);
			if (outside > 0) {
				log(
					`warning: ${outside} tag(s) on "${capture.name}" lie outside the stored image and were dropped`
				);
			}
			if (missing.size > 0) {
				log(`warning: tagged keys absent from Crowdin: ${[...missing].join(", ")}`);
			}
		} catch (error) {
			failed++;
			log(
				`warning: could not upload "${capture.name}" (${error instanceof Error ? error.message : String(error)}); continuing`
			);
		}
	}
	if (textFallbacks > 0) {
		log(`${textFallbacks} tag(s) resolved by source-text fallback instead of identifier`);
	}
	if (failed > 0) {
		log(`${failed} of ${captures.length} screenshot(s) failed to upload; re-run to replace them`);
		process.exitCode = 1;
	}
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
