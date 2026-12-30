import type EnUS from "@/public/locales/en-US.json.d";
import type { ContentToBackgroundSendOnlyMessages, DevToolsMessages, Nullable } from "@/src/types";
import type { InnertubeLoadMessage } from "@/src/utils/messaging";

import { initialDefaultsWritten, setDefaultValues } from "@/src/defaults";
import { availableLocales } from "@/src/i18n/constants";
import { DEV_MODE } from "@/src/utils/config/env";
import { applyManagedSettings } from "@/src/utils/config/managed";
import { updateStoredSettings } from "@/src/utils/config/storage";
import {
	parseApplyCustomCssMessage,
	parseCustomCssCode,
	PENDING_CUSTOM_CSS_APPLY_KEY,
	WEBSITE_BRIDGE_APPLY_MESSAGE_TYPE
} from "@/src/utils/customCssApply";
import {
	reinjectContentScriptsAfterReload,
	startHotReloadClient
} from "@/src/utils/dev/hotReloadClient";
import { normalizeScreenshotSaveDir } from "@/src/utils/format/saveDir";
import { INNERTUBE_LOAD_TYPE } from "@/src/utils/messaging";
import { isSupportedYouTubeHostname, YOUTUBE_MATCH_PATTERNS } from "@/src/utils/url/constants";

import { version } from "../../../package.json";

/**
 * The page-world embedded bundle, injected with `chrome.scripting.executeScript`. The path is
 * fixed (hash-free) by the build, and the manifest still lists it as a web-accessible resource
 * for the devtools bridge; the page itself no longer loads it by URL.
 */
const EMBEDDED_SCRIPT_FILE = "src/pages/embedded/index.js";
/**
 * The manifest content script (and its stylesheet) under their fixed build paths. Injected by
 * the startup sweep below into tabs whose `document_start` already passed when the extension
 * loaded; fresh documents keep arriving through the manifest declaration.
 */
const CONTENT_SCRIPT_FILE = "src/pages/content/index.js";
const CONTENT_STYLE_FILE = "contentStyle.css";
/**
 * The on-demand Innertube chunk (`innertube_load`), injected into a tab's MAIN world once per
 * document. A second ask in the same document is answered without re-running the IIFE; a full
 * navigation clears the entry, because the page-world slot does not survive a load - without
 * that, every ask after the first navigation would be skipped and time out waiting for a slot
 * that can never arrive. Dropped when the tab closes so a recycled id can never block a later
 * injection.
 */
const INNERTUBE_SCRIPT_FILE = "src/pages/innertube/index.js";
const innertubeInjectedTabs = new Set<number>();
chrome.tabs.onRemoved.addListener((tabId) => {
	innertubeInjectedTabs.delete(tabId);
});
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
	// A loading tab is a new document: whatever was injected went with the old one.
	if (changeInfo.status === "loading") innertubeInjectedTabs.delete(tabId);
});
let openYouTubeTabSweep: Promise<void> | undefined;
/**
 * Activate already-open YouTube tabs the manifest content script never reached.
 *
 * The manifest declares the content script at `document_start`, which only fires for documents
 * loaded after the extension is present. A tab restored by session restore before the extension
 * was installed (or left open across a disable/re-enable or an update) keeps running without the
 * extension until it navigates, so every worker start sweeps the open YouTube tabs and injects
 * the script (plus its stylesheet, which `executeScript` does not deliver) into the ones missing
 * it. The manifest declaration stays: this only complements it for documents already loaded.
 *
 * Safe and cheap on every wake: a tiny probe reads the content script's per-document latch in
 * the tab's isolated world and skips tabs that already run it, so the content bundle is not
 * re-parsed on each worker restart; the latch itself (see `src/pages/content/index.ts`) makes a
 * raced double injection a no-op. Concurrent calls (worker start racing `onInstalled` /
 * `onStartup`) share one in-flight sweep. Discarded tabs are skipped: they have no document to
 * inject into, and the manifest catches them when a restore creates one. A tab that closed,
 * navigated, or is not injectable mid-sweep fails only its own probe/injection and is retried
 * on the next sweep.
 */
function activateContentScriptInOpenYouTubeTabs(): Promise<void> {
	openYouTubeTabSweep ??= (async () => {
		let tabs: chrome.tabs.Tab[];
		try {
			tabs = await chrome.tabs.query({ url: YOUTUBE_MATCH_PATTERNS });
		} catch {
			return;
		}
		for (const tab of tabs) {
			if (tab.id === undefined || tab.discarded) continue;
			const target = { tabId: tab.id };
			try {
				/**
				 * The latch property name is a literal on purpose: a `func` injection is serialized
				 * into the tab, so it cannot close over a shared constant. Keep it in step with
				 * `__yteContentInjected` in `src/pages/content/index.ts`.
				 */
				const probe = await chrome.scripting.executeScript({
					func: () =>
						(globalThis as { __yteContentInjected?: boolean }).__yteContentInjected === true,
					injectImmediately: true,
					target
				});
				if (probe[0]?.result === true) continue;
				await chrome.scripting.insertCSS({ files: [CONTENT_STYLE_FILE], target });
				await chrome.scripting.executeScript({
					files: [CONTENT_SCRIPT_FILE],
					injectImmediately: true,
					target
				});
			} catch {
				// Tab closed, navigated, or not injectable: skip it; a later sweep retries.
			}
		}
	})().finally(() => {
		openYouTubeTabSweep = undefined;
	});
	return openYouTubeTabSweep;
}

/**
 * Worker start is the first-start-after-install/enable/reload moment, where pre-opened tabs can
 * exist; `onInstalled` / `onStartup` below repeat the sweep for the cases where this worker was
 * already running when they fire. The probe and the content-script latch keep repeats no-ops.
 */
void activateContentScriptInOpenYouTubeTabs();

/**
 * No build-target constant reaches this worker (the pipeline picks the Chrome/Firefox manifests at
 * build time only), so the browser id for the welcome page is sniffed from the worker user agent:
 * an Edge agent also carries Chrome tokens and a Firefox one carries neither, so Edge is checked
 * first. An absent or empty agent yields no id and the parameter is omitted.
 */
function buildGoodbyeUrl(): string {
	return buildLifecycleUrl("goodbye");
}
function buildLifecycleUrl(page: "goodbye" | "welcome"): string {
	const userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent;
	const browserId = detectBrowserId(userAgent);
	const base = `https://yt-enhancer.dev/${page}?v=${encodeURIComponent(version)}`;
	return browserId ? `${base}&browser=${browserId}` : base;
}
function buildWelcomeUrl(): string {
	return buildLifecycleUrl("welcome");
}
function detectBrowserId(userAgent: string): "chrome" | "edge" | "firefox" | undefined {
	if (!userAgent) return undefined;
	if (userAgent.includes("Edg/")) return "edge";
	if (userAgent.includes("Firefox/")) return "firefox";
	return "chrome";
}
/**
 * Handles a snippet handed over by the project website for review in the options page. The sender
 * origin is re-checked beyond the manifest matches, the message shape is validated strictly, and
 * the code itself is never logged; anything rejected stores nothing and opens nothing.
 */
async function handleApplyCustomCssMessage(
	message: unknown,
	sender: chrome.runtime.MessageSender
): Promise<{ ok: boolean }> {
	if (!isAllowedCustomCssApplySender(sender)) return { ok: false };
	const code = parseApplyCustomCssMessage(message);
	if (code === null) return { ok: false };
	return storePendingCustomCssApply(code);
}

function isAllowedCustomCssApplySender(sender: chrome.runtime.MessageSender): boolean {
	if (!sender.url) return false;
	try {
		const { origin } = new URL(sender.url);
		return origin === "https://yt-enhancer.dev";
	} catch {
		return false;
	}
}
/**
 * Upper bound on a screenshot data URL crossing to this worker. A 4K PNG is a
 * few megabytes of binary (about a third more as base64), so this only refuses
 * payloads no screenshot can reach, not real captures.
 */
const MAX_SCREENSHOT_DATA_URL_LENGTH = 50_000_000;
/**
 * Saves a screenshot into the configured Downloads-relative subfolder. The
 * final path is built here from the stored screenshotButton config, not from
 * the relayed payload, and only a tab on a supported YouTube host with the
 * feature enabled may trigger it: the window relay is reachable from page
 * scripts, so this re-check is the boundary that keeps a page from downloading
 * arbitrary content into the user's folder.
 */
async function downloadScreenshotToSaveDir(
	payload: { dataUrl: string; filename: string },
	sender: chrome.runtime.MessageSender
): Promise<{ downloadId?: number; ok: boolean }> {
	const tabUrl = sender.tab?.url;
	if (!tabUrl) return { ok: false };
	try {
		if (!isSupportedYouTubeHostname(new URL(tabUrl).hostname)) return { ok: false };
	} catch {
		return { ok: false };
	}
	try {
		const stored = await chrome.storage.local.get("screenshotButton");
		const config = stored.screenshotButton as
			| undefined
			| { button?: { enabled?: unknown }; saveDir?: unknown };
		if (config?.button?.enabled !== true) return { ok: false };
		const saveDir =
			typeof config.saveDir === "string" ? normalizeScreenshotSaveDir(config.saveDir) : null;
		// An empty saveDir means the Downloads root, which the content script handles
		// with an anchor download; this worker path exists only for a subfolder.
		if (!saveDir) return { ok: false };
		const downloadId = await new Promise<number>((resolve, reject) => {
			chrome.downloads.download(
				{ filename: `${saveDir}/${payload.filename}`, saveAs: false, url: payload.dataUrl },
				(id) => {
					if (chrome.runtime.lastError) {
						reject(new Error(chrome.runtime.lastError.message));
					} else {
						resolve(id ?? -1);
					}
				}
			);
		});
		return { downloadId, ok: true };
	} catch (error) {
		console.error("[yte] Failed to save screenshot to the configured subfolder:", error);
		return { ok: false };
	}
}

/**
 * Validates a `downloadScreenshot` relay payload. The file name must be a plain
 * name with no separators (the subfolder comes from stored config, never from
 * the caller) and the payload must be a base64 image data URL, which is the
 * only form a content-script canvas can hand across contexts.
 */
function parseDownloadScreenshotMessage(
	data: unknown
): Nullable<{ dataUrl: string; filename: string }> {
	if (typeof data !== "object" || data === null) return null;
	const { dataUrl, filename } = data as { dataUrl?: unknown; filename?: unknown };
	if (typeof dataUrl !== "string" || typeof filename !== "string") return null;
	if (dataUrl.length === 0 || dataUrl.length > MAX_SCREENSHOT_DATA_URL_LENGTH) return null;
	if (!/^data:image\/(?:png|jpeg|webp);base64,/.test(dataUrl)) return null;
	if (
		filename.length === 0 ||
		filename.length > 255 ||
		filename === "." ||
		filename === ".." ||
		filename.includes("/") ||
		filename.includes("\\")
	) {
		return null;
	}
	return { dataUrl, filename };
}

/**
 * Stores a validated snippet for review in the options page and opens that page as a full tab.
 * `chrome.runtime.openOptionsPage()` is deliberately not used: Chrome shows it as a narrow modal
 * over `chrome://extensions`, which cramps the CSS editor the banner preview sits above.
 */
async function storePendingCustomCssApply(code: string): Promise<{ ok: boolean }> {
	try {
		await chrome.storage.local.set({ [PENDING_CUSTOM_CSS_APPLY_KEY]: { code, ts: Date.now() } });
		await chrome.tabs.create({ url: "/src/pages/options/index.html" });
	} catch (error) {
		console.error("[Background] Failed to store a pending CSS snippet for review:", error);
		return { ok: false };
	}
	return { ok: true };
}

/**
 * Registered once per worker start near the startup block above; the call is idempotent across
 * restarts, and repeating it keeps the version current after updates. The guard keeps unit test
 * environments and builds without the API from throwing at import time.
 */
if (typeof chrome.runtime.setUninstallURL === "function") {
	void chrome.runtime.setUninstallURL(buildGoodbyeUrl());
}

const sentRequestIds = new Set<string>();
/** Bounds the devtools requestId dedup set so page-relayed requests cannot grow it forever. */
const MAX_TRACKED_REQUEST_IDS = 5000;

/**
 * Static import on purpose. A dynamic import here made the pages build emit
 * `__vitePreload` into the service worker graph, and Rolldown hosted that helper
 * in the Monaco vendor chunk (`window` is not defined in a service worker).
 * Production tree-shakes this call; Monaco never belongs on the SW import path.
 */
if (DEV_MODE) {
	startHotReloadClient();
	void reinjectContentScriptsAfterReload();
}

chrome.runtime.onInstalled.addListener((details) => {
	void (async () => {
		/**
		 * Install/update is the moment pre-opened tabs exist (session-restored tabs loaded before
		 * this extension arrived). Swept before the early return below so it runs regardless of
		 * the settings-page policy; it also covers an already-running worker, which the
		 * worker-start call above cannot see.
		 */
		void activateContentScriptInOpenYouTubeTabs();
		const { openSettingsOnMajorOrMinorVersionChange: openSettingsOnMajorOrMinorVersionChange } =
			(await setDefaultValues().catch((err) => {
				console.error("[Background] Failed to set default values:", err);
				return undefined;
			})) ?? {};
		// After the defaults, so a policy value is merged into a complete configuration.
		await applyManagedSettingsAfterDefaults();
		const { previousVersion, reason } = details;
		if (!openSettingsOnMajorOrMinorVersionChange) return;
		switch (reason) {
			case "install": {
				// Open the options page after install, then the welcome page second so it is the
				// active tab on first run (both default to active, the last one created wins).
				void chrome.tabs.create({ url: "/src/pages/options/index.html" });
				void chrome.tabs.create({ url: buildWelcomeUrl() });
				break;
			}
			case "update": {
				if (!previousVersion) return;
				if (
					isNewMajorVersion(previousVersion as VersionString, version as VersionString) ||
					isNewMinorVersion(previousVersion as VersionString, version as VersionString)
				) {
					// Open options page if a new major or minor version is released
					void chrome.tabs.create({ url: "/src/pages/options/index.html" });
				}
				void updateStoredSettings();
				break;
			}
		}
	})();
});
/**
 * Registering this listener is also what makes the browser start the background with itself, so
 * policy values are applied at every startup and not only when a page first messages it.
 */
chrome.runtime.onStartup.addListener(() => {
	// Browser start can restore tabs loaded before this extension existed; see the sweep.
	void activateContentScriptInOpenYouTubeTabs();
	void applyManagedSettingsAfterDefaults();
});
if (typeof chrome.runtime.onMessageExternal?.addListener === "function") {
	chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
		void (async () => {
			sendResponse(await handleApplyCustomCssMessage(message, sender));
		})();
		// Keeps the channel open until the store and options-open attempt answers.
		return true;
	});
}
type VersionString = `${string}.${string}.${string}`;

/**
 * Importing `@/src/defaults` starts a read-then-write of every setting; one that lands after the
 * managed settings would put the old values back, so those wait for it.
 */
async function applyManagedSettingsAfterDefaults() {
	await initialDefaultsWritten;
	await applyManagedSettings().catch((err) => {
		console.error("[Background] Failed to apply managed settings:", err);
	});
}
function isNewMajorVersion(oldVersion: VersionString, newVersion: VersionString) {
	const [oldMajorVersion] = oldVersion.split(".");
	const [newMajorVersion] = newVersion.split(".");
	return oldMajorVersion !== newMajorVersion;
}
function isNewMinorVersion(oldVersion: VersionString, newVersion: VersionString) {
	const [, oldMinorVersion] = oldVersion.split(".");
	const [, newMinorVersion] = newVersion.split(".");
	return oldMinorVersion !== newMinorVersion;
}
chrome.runtime.onMessage.addListener(
	(
		message:
			| ContentToBackgroundSendOnlyMessages
			| DevToolsMessages["request"]
			| InnertubeLoadMessage
			| { code?: unknown; source?: string; type: typeof WEBSITE_BRIDGE_APPLY_MESSAGE_TYPE },
		sender,
		sendResponse
	) => {
		const { source, type } = message;

		/**
		 * Website-bridge snippet delivery (see `src/pages/websiteBridge/index.ts`): the bridge
		 * content script forwards the website button's snippet here because the page itself cannot
		 * message the extension (Firefox) or used a different extension ID (unpacked Chromium).
		 * Only a tab sender on the allowed website origin may use it: the tab requirement is what
		 * separates the manifest-injected bridge from page-relayed messages, and the origin check
		 * is the same one the external path applies. The page-controlled event fields are never
		 * treated as authentication on their own.
		 */
		if (type === WEBSITE_BRIDGE_APPLY_MESSAGE_TYPE) {
			void (async () => {
				const code =
					sender.tab && isAllowedCustomCssApplySender(sender)
						? parseCustomCssCode((message as { code?: unknown }).code)
						: null;
				sendResponse(code === null ? { ok: false } : await storePendingCustomCssApply(code));
			})();
			return true;
		}

		if (source === "devtools" && typeof type === "string" && type.startsWith("devtools_")) {
			/**
			 * DevTools requests originate from the extension's own devtools pages. A tab sender
			 * means the message was relayed from page context, which is not an authorized source:
			 * the page-controlled fields (source, type) are not authentication.
			 *
			 * devtools_invalidate_cache is the exception: development mode sends it from the
			 * content script itself when a config key changes, so a tab sender here is that
			 * listener rather than the page, and no window-message bridge forwards this type
			 * for a relay to copy. Its handler only broadcasts a cache invalidation, nothing
			 * that writes.
			 */
			if (sender.tab && type !== "devtools_invalidate_cache") return false;
			const { requestId, tabId } = message;
			if (type === "devtools_invalidate_cache") {
				const data = message;
				chrome.tabs.query({ url: "https://*.youtube.com/*" }, (tabs) => {
					for (const tab of tabs) {
						if (tab.id === undefined) continue;
						void chrome.tabs.sendMessage(tab.id, {
							action: "invalidate_cache",
							data: { keys: data.data?.keys },
							source: "background"
						});
					}

					sendResponse({
						action: "data_response",
						data: { ok: true },
						requestId,
						source: "background",
						tabId: 0,
						type
					});
				});
				return true;
			}

			// Deduplicate: skip if we already sent this requestId. The set is bounded so
			// page-relayed requests cannot grow it without limit.
			if (requestId && sentRequestIds.has(requestId)) return true;
			if (requestId) {
				if (sentRequestIds.size >= MAX_TRACKED_REQUEST_IDS) sentRequestIds.clear();
				sentRequestIds.add(requestId);
			}

			chrome.tabs.query({ url: "https://*.youtube.com/*" }, (tabs) => {
				const targetTab = tabId !== undefined ? tabs.find((t) => t.id === tabId) : tabs[0];
				if (!targetTab?.id) {
					return sendResponse({
						action: "data_response",
						data: null,
						requestId: requestId ?? "",
						source: "background",
						tabId: 0,
						type
					});
				}
				return chrome.tabs.sendMessage(targetTab.id, message, (response: unknown) => {
					sendResponse(response);
				});
			});
			return true;
		}

		// Handle regular background messages
		const typedMessage = message as ContentToBackgroundSendOnlyMessages | InnertubeLoadMessage;
		switch (typedMessage.type) {
			/**
			 * Screenshot subfolder save (see `downloadScreenshotToSaveDir`): the data URL
			 * crosses because a content-script blob URL is unusable in this worker, and
			 * the Downloads-relative path is rebuilt from stored config here.
			 */
			case "downloadScreenshot": {
				const payload = parseDownloadScreenshotMessage((typedMessage as { data?: unknown }).data);
				void (async () => {
					sendResponse(
						payload === null ? { ok: false } : await downloadScreenshotToSaveDir(payload, sender)
					);
				})();
				/** Keeps the message channel open until the download answers. */
				return true;
			}
			/**
			 * Locale files are read here, never in the content script: Chrome ≥157 refuses a
			 * `chrome-extension://` load initiated from any context inside the youtube.com
			 * document — the content script's isolated world included, which is why the
			 * fetch used to fail there — while this worker runs at extension origin with no
			 * frame around it. The content script relays the page's request and gets the
			 * parsed messages back; no URL crosses the window bridge either way.
			 */
			case "getTranslations": {
				const {
					data: { locale }
				} = typedMessage;
				void (async () => {
					let translations: Nullable<EnUS> = null;
					/** The requester picks the path segment, so only a known locale may reach getURL. */
					if (availableLocales.includes(locale)) {
						try {
							const response = await fetch(chrome.runtime.getURL(`locales/${locale}.json`));
							if (response.ok) translations = (await response.json()) as EnUS;
						} catch {
							// Unreadable file: answer `null` so the caller throws instead of waiting out its timeout.
							translations = null;
						}
					}
					sendResponse({ locale, translations });
				})();
				/** Keeps the message channel open until the locale fetch answers. */
				return true;
			}
			/**
			 * Page-world delivery of the embedded bundle. Chrome ≥157 refuses the page-initiated
			 * `chrome-extension://` module tag, so the content script asks for this injection
			 * instead: `world: "MAIN"` runs the file in the page, `injectImmediately` skips the
			 * idle deadline, and the bundle is a self-contained IIFE (no module graph, no WAR
			 * load from the page). Only the content script can ask: the window-message relay
			 * forwards `request_action` solely for `pauseBackgroundPlayers`.
			 */
			case "injectEmbedded": {
				const tabId = sender.tab?.id;
				if (tabId === undefined) {
					console.error("[yte] injectEmbedded request arrived without a sender tab");
					sendResponse({ ok: false });
					return false;
				}
				chrome.scripting.executeScript(
					{
						files: [EMBEDDED_SCRIPT_FILE],
						injectImmediately: true,
						target: { tabId },
						world: "MAIN"
					},
					() => {
						/**
						 * `lastError` must be read inside the callback: an unread error makes
						 * Chrome log "Unchecked runtime.lastError" on its own.
						 */
						/**
						 * Deliberately the same shape as the pauseBackgroundPlayers callback
						 * below: read `chrome.runtime.lastError` in place, never store it.
						 */
						if (chrome.runtime.lastError) {
							console.error(
								`[yte] Could not inject ${EMBEDDED_SCRIPT_FILE} into tab ${tabId}: ${chrome.runtime.lastError.message}`
							);
							sendResponse({ ok: false });
							return;
						}
						sendResponse({ ok: true });
					}
				);
				/** Keeps the message channel open until the executeScript callback answers. */
				return true;
			}
			/**
			 * On-demand second chunk: the embedded world's Innertube loader asks for it through the
			 * window-message relay (the same `request_action` path as `injectEmbedded`), and the file
			 * is injected into this tab's MAIN world at most once — the slot it publishes is
			 * page-world state, so a second run would only re-register the factory.
			 */
			case INNERTUBE_LOAD_TYPE: {
				const tabId = sender.tab?.id;
				if (tabId === undefined) {
					console.error("[yte] innertube_load request arrived without a sender tab");
					sendResponse({ ok: false });
					return false;
				}
				if (innertubeInjectedTabs.has(tabId)) {
					sendResponse({ ok: true });
					return false;
				}
				innertubeInjectedTabs.add(tabId);
				chrome.scripting.executeScript(
					{
						files: [INNERTUBE_SCRIPT_FILE],
						injectImmediately: true,
						target: { tabId },
						world: "MAIN"
					},
					() => {
						/**
						 * `lastError` must be read inside the callback: an unread error makes
						 * Chrome log "Unchecked runtime.lastError" on its own.
						 */
						if (chrome.runtime.lastError) {
							// Failed injection must not wedge the tab: drop it so the next ask retries.
							innertubeInjectedTabs.delete(tabId);
							console.error(
								`[yte] Could not inject ${INNERTUBE_SCRIPT_FILE} into tab ${tabId}: ${chrome.runtime.lastError.message}`
							);
							sendResponse({ ok: false });
							return;
						}
						sendResponse({ ok: true });
					}
				);
				/** Keeps the message channel open until the executeScript callback answers. */
				return true;
			}
			case "pauseBackgroundPlayers": {
				const senderTabId = sender.tab?.id;
				/**
				 * The stored feature policy is enforced here, not only at the message source: the
				 * content script relays page-originated messages, and a disabled feature must not
				 * pause other tabs no matter what a page sends.
				 */
				void (async () => {
					let enabled = false;
					try {
						const stored = await chrome.storage.local.get("pauseBackgroundPlayers");
						const config = stored.pauseBackgroundPlayers as undefined | { enabled?: unknown };
						enabled = config?.enabled === true;
					} catch (error) {
						console.error("[Background] Failed to read pauseBackgroundPlayers config:", error);
						return;
					}
					if (!enabled) return;
					chrome.tabs.query({ url: "https://*.youtube.com/*" }, (tabs) => {
						for (const tab of tabs) {
							if (tab.id === senderTabId) continue;
							if (tab.id !== undefined) {
								chrome.scripting.executeScript(
									{
										func: () => {
											const hasVideoPiP =
												"pictureInPictureElement" in document && !!document.pictureInPictureElement;
											const hasDocumentPiP =
												"documentPictureInPicture" in window &&
												!!(
													window as Window & {
														documentPictureInPicture?: { window: Nullable<Window> };
													}
												).documentPictureInPicture?.window;
											if (hasVideoPiP || hasDocumentPiP) return;
											const videos = document.querySelectorAll("video");
											videos.forEach((video) => {
												if (!video.paused) {
													video.pause();
												}
											});
											const audios = document.querySelectorAll("audio");
											audios.forEach((audio) => {
												if (!audio.paused) {
													audio.pause();
												}
											});
										},
										target: { tabId: tab.id }
									},
									(results) => {
										if (chrome.runtime.lastError) {
											console.error(chrome.runtime.lastError.message);
										} else {
											if (results[0].result) {
												console.log("[Background] Paused audios in tab:", {
													results: results[0].result,
													tabId: tab.id
												});
											}
										}
									}
								);
							}
						}
					});
				})();
				break;
			}
		}
	}
);
