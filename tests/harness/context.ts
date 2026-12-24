import type { BrowserContext, Page } from "@playwright/test";

import { chromium, firefox } from "@playwright/test";
import { existsSync } from "fs";
import { cp, mkdtemp } from "fs/promises";
import { tmpdir } from "os";
import { basename, join } from "path";
import { withExtension } from "playwright-webextext";
import { cwd } from "process";

// Headless by default: a run that forgets its flag must never open a window (background and
// agent runs depend on that). Set PLAYWRIGHT_HEADED=1 for a visible window, e.g. debugging;
// PLAYWRIGHT_HEADLESS=1 is still accepted but now redundant - headless is already the default.
// The saved login profile keeps working either way (the launch below stays headless: false
// with an explicit --headless=chrome argument for chromium).
const headless = !process.env.PLAYWRIGHT_HEADED;
export const AUTH_PROFILE = join(cwd(), "playwright", ".auth-profile");
// Left out of every profile copy: caches are worthless in a throwaway copy, and the saved service worker registration
// is stale by definition. With it in place YouTube's service worker sat in front of every navigation and, under load,
// sometimes never issued the fetch, which showed up as document requests that were never sent for 30 s at a time.
const PROFILE_COPY_SKIP = new Set([
	"BrowserMetrics",
	"Cache",
	"Code Cache",
	"CrashpadMetrics-active.pma",
	"DawnGraphiteCache",
	"DawnWebGPUCache",
	"GPUCache",
	"GrShaderCache",
	"Service Worker",
	"ShaderCache"
]);

type CreateExtensionContextOptions = {
	/**
	 * Extra unpacked extensions loaded alongside ours. Used by specs that need a third-party
	 * extension's real DOM (SponsorBlock) instead of a stub of it.
	 */
	extraExtensions?: string[];
	/**
	 * Set to `false` to leave the browser's audio audible — demo recordings
	 * that capture system loopback need the tab to actually render sound.
	 * Default keeps the suite's muted behavior (see the launch comments).
	 */
	muteAudio?: boolean;
	/**
	 * Record every page of the context into `dir` (Playwright's `recordVideo`,
	 * written as WebM when a page closes). Off by default: the E2E suite and
	 * the crowdin capture never record. The test runner's `use.video` option
	 * does not reach contexts this factory builds (it calls
	 * `launchPersistentContext` itself), which is why recording has to be
	 * passed through here explicitly.
	 */
	recordVideo?: { dir: string; size: { height: number; width: number } };
	/**
	 * Context viewport. Omitted keeps Playwright's default (1280x720). The demo
	 * recorder sets it to the same size it records, because `recordVideo.size`
	 * scales the page to itself when the two differ.
	 */
	viewport?: { height: number; width: number };
};

export async function createExtensionContext(
	browserName: string,
	options: CreateExtensionContextOptions = {}
): Promise<{ context: BrowserContext; userDataDir: string }> {
	const pathToExtension = getExtensionPath(browserName);
	const baseBrowser = browserName === "firefox" ? firefox : chromium;
	// withExtension takes a single path or a list. A list is only built when a test opts into more
	// than our own extension, so the default launch is unchanged for every other spec.
	const extraExtensions = options.extraExtensions ?? [];
	const browserType = withExtension(
		baseBrowser,
		extraExtensions.length > 0 ? [pathToExtension, ...extraExtensions] : pathToExtension
	);
	const userDataDir = await mkdtemp(join(tmpdir(), `pw-${browserName}-`));
	if (existsSync(AUTH_PROFILE)) {
		await cp(AUTH_PROFILE, userDataDir, {
			filter: (source) => !PROFILE_COPY_SKIP.has(basename(source)),
			recursive: true
		});
	}
	const muteAudio = options.muteAudio !== false;
	const context = await browserType.launchPersistentContext(userDataDir, {
		acceptDownloads: true,
		// Mirrors the suite's chromium project: the screenshot demo runs the
		// feature's copy-to-clipboard path (`saveAs: "both"`), whose success
		// tooltip is the demo's visible proof that the click did something.
		...(browserName === "chromium" ? { permissions: ["clipboard-read", "clipboard-write"] } : {}),
		// Test browsers run muted: the suite plays real YouTube audio and the maintainer hears every run.
		// Chromium honours --mute-audio below, but that flag does not exist on Firefox, so the suite came
		// out of the speakers on every Firefox run. media.volume_scale scales the cubeb output stream
		// instead, and it is applied only inside AudioStream::SetVolume (plus the Web Audio graph's global
		// volume), so video.muted and video.volume keep their real values: the specs that mute the player
		// and then assert it unmutes still see the state they assert on. Both are skipped for
		// muteAudio: false (demo recordings that capture system loopback need real sound).
		...(browserName === "firefox" && muteAudio
			? { firefoxUserPrefs: { "media.volume_scale": "0" } }
			: {}),
		args: [
			...(muteAudio ? ["--mute-audio"] : []),
			...(headless && browserName === "chromium" ? ["--headless=chrome"] : [])
		],
		downloadsPath: join(cwd(), "playwright-downloads"),
		headless: false,
		// YouTube registers a service worker on the first load; see PROFILE_COPY_SKIP for what it did to navigations.
		serviceWorkers: "block",
		...(options.recordVideo ? { recordVideo: options.recordVideo } : {}),
		...(options.viewport ? { viewport: options.viewport } : {})
	});
	await context.addInitScript(() => {
		localStorage.setItem("yt-remote-theme-name", "dark");
	});
	return { context, userDataDir };
}

export async function getExtensionOrigin(context: BrowserContext): Promise<string> {
	// The background service worker (and any page the extension opened on install) carries the id, so no
	// YouTube load is needed to learn it; the load is only the fallback for a browser that offers neither.
	const isExtensionUrl = (url: string) =>
		url.startsWith("chrome-extension://") || url.startsWith("moz-extension://");
	const known =
		context
			.pages()
			.find((p) => isExtensionUrl(p.url()))
			?.url() ??
		context
			.serviceWorkers()
			.find((w) => isExtensionUrl(w.url()))
			?.url();
	// Node's URL reports an opaque ("null") origin for extension schemes, so the origin is assembled by hand.
	const originOf = (url: string) => {
		const { host, protocol } = new URL(url);
		return `${protocol}//${host}`;
	};
	if (known) return originOf(known);
	const worker = await context
		.waitForEvent("serviceworker", { predicate: (w) => isExtensionUrl(w.url()), timeout: 10_000 })
		.catch(() => null);
	if (worker) return originOf(worker.url());

	const page = context.pages()[0] ?? (await context.newPage());

	await page.goto("https://www.youtube.com", { waitUntil: "domcontentloaded" });
	// The WAR script tag that used to carry the origin is gone (the embedded
	// bundle is injected with chrome.scripting.executeScript instead); the content script publishes the same
	// origin on <html> at document_start.
	await page.waitForSelector("html[data-yte-extension-origin]", {
		state: "attached",
		timeout: 15_000
	});
	const raw = await page.evaluate(() =>
		document.documentElement.getAttribute("data-yte-extension-origin")
	);

	// Same shape as the old `new URL(script.src).origin`: scheme and host only, no trailing slash.
	// Node's URL reports an opaque ("null") origin for extension schemes, so assemble it by hand.
	const { host, protocol } = new URL(raw!);
	return `${protocol}//${host}`;
}

export async function getPrimaryPage(context: BrowserContext): Promise<Page> {
	let [page] = context.pages();
	if (!page) page = await context.newPage();
	// The extension's onInstalled handler opens its options page, whose React surface refetches on a
	// 75 ms interval through the service worker for the life of the context, a permanent contention
	// tax that starved the heaviest readiness gates. No spec needs this tab (the options fixture has
	// its own discovery path), so drop it; visibility is deliberately untouched here, since
	// fronting pages globally loads extra videos and breaks the visibility-sensitive specs.
	for (const other of context.pages()) {
		if (other !== page && other.url().startsWith("chrome-extension://"))
			await other.close().catch(() => {});
	}
	await Promise.all(
		context
			.pages()
			.filter((p) => p !== page && (!p.url() || p.url() === "about:blank"))
			.map((p) => p.close().catch(() => {}))
	);
	return page;
}

function getExtensionPath(browserName: string): string {
	return join(
		cwd(),
		`dist/${
			browserName === "chromium" ? "Chrome" : browserName === "firefox" ? "Firefox" : "Chrome"
		}`
	);
}
