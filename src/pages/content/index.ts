import browser from "webextension-polyfill";

import type { ContentToBackgroundSendOnlyMessages } from "@/src/types";

import { startDevelopmentMode } from "@/src/pages/content/development";
import { storageListeners } from "@/src/pages/content/storageForwarding";
import { seedPersistedVolumeAtStart } from "@/src/pages/content/volumeSeeding";
import {
	defaultConfiguration,
	onWindowMessage,
	registerStorageForwardingHooks,
	storage
} from "@/src/pages/content/windowMessageDispatcher";
import { DEV_MODE } from "@/src/utils/config/env";
import { READY_ATTR, waitForReady } from "@/src/utils/embedded/instanceLiveness";

type ContentScriptGlobal = {
	__yteContentInjected?: boolean;
	__yteDevReinject?: boolean;
};
const contentScriptGlobal = globalThis as ContentScriptGlobal;
/**
 * Per-document latch for this script itself. The background worker proactively injects this file
 * into YouTube tabs that were already open when the extension loaded (their `document_start`
 * already passed), and a worker wake can repeat that sweep, so a second unforced execution in
 * the same document must be a no-op: the module-level state above (imported dispatcher's caches,
 * `embeddedScriptInjected`, `storageForwardingEnabled`) is per-execution, so without the latch
 * the window/storage listeners below would register twice. The latch lives on the isolated
 * world's `globalThis` because that scope survives re-execution in the same document and is
 * invisible to the page; the background sweep probes the same property (by this literal name)
 * before re-injecting the bundle. A fresh navigation gets a fresh document and a fresh latch.
 *
 * `__yteDevReinject` is the one exception: the dev hot-reload client sets it before
 * re-executing this file, and that forced pass must initialize so `development.ts` can read the
 * flag, post its takeover message, and dispose this older instance.
 */
const shouldInitializeContentScript =
	contentScriptGlobal.__yteDevReinject === true ||
	contentScriptGlobal.__yteContentInjected !== true;
contentScriptGlobal.__yteContentInjected = true;

/**
 * Page-visible extension origin, set unconditionally (dev and prod) from this isolated-world
 * document_start script. The page-world `<script src="…/src/pages/embedded/index.js">` tag is
 * gone; it used to expose the same origin through its `src`, and the test harness reads this
 * attribute instead of waiting for a tag that no longer exists. Not a new leak: the origin was already
 * page-visible via the web-accessible script tag (same value, same audience).
 */
if (shouldInitializeContentScript) {
	document.documentElement.setAttribute("data-yte-extension-origin", browser.runtime.getURL(""));
}

/** SPA navigations reuse the document, so the bundle is injected once per document (see below). */
let embeddedScriptInjected = false;
/**
 * Chrome ≥157 refuses the page-initiated `chrome-extension://` **module** script tag that used
 * to deliver the embedded bundle ("Unsafe attempt to load URL ... from frame with URL ..."),
 * so the content script asks the background worker to inject it into the page world instead:
 * `chrome.scripting.executeScript({ world: "MAIN", files: [...], injectImmediately: true })`.
 * The message is the only trigger; the bundle is a self-contained IIFE, so no WAR entry is
 * needed for the load itself.
 *
 * `force` bypasses the per-document latch for the development hot-reload swap, where a fresh
 * copy must replace the disposed instance inside the same document.
 */
const injectEmbeddedScript = (force = false): void => {
	/** SPA navigations reuse the document: one injection per document, as the tag latch did. */
	if (embeddedScriptInjected && !force) return;
	embeddedScriptInjected = true;
	void browser.runtime
		.sendMessage({
			action: "request_action",
			data: undefined,
			source: "content",
			type: "injectEmbedded"
		} satisfies ContentToBackgroundSendOnlyMessages)
		.catch((error: unknown) => {
			const message = error instanceof Error ? error.message : String(error);
			/**
			 * A lost reply is not proof the injection failed: the worker dispatches
			 * `executeScript` before it can answer, so it may have injected and then
			 * died (or this document was replaced) before the reply crossed. Keep the
			 * latch; if the bundle never runs, the readiness wait below reports it.
			 */
			if (/channel closed|port closed/i.test(message)) {
				console.warn(
					"[yte] Embedded-script injection reply lost (message channel closed); assuming the injection was dispatched:",
					error
				);
				return;
			}
			/**
			 * Any other rejection means the background never answered, so nothing was
			 * injected. Drop the latch so a later request (dev swap, a retry) can try.
			 */
			embeddedScriptInjected = false;
			console.error("[yte] Embedded-script injection request failed:", error);
		});
};
const appendEmbeddedScript = () => {
	injectEmbeddedScript();
};
const scheduleEmbeddedScript = () => {
	if (document.readyState === "loading") {
		document.addEventListener("readystatechange", () => {
			if (document.readyState === "interactive") appendEmbeddedScript();
		});
	} else {
		appendEmbeddedScript();
	}
};

if (shouldInitializeContentScript) {
	void seedPersistedVolumeAtStart();
}

/**
 * State only reaches the page in response to an explicit request; the embedded script asks for
 * what it needs (bootstrap, and videoHistory per navigation) instead of receiving a startup
 * broadcast of the complete persisted state.
 */
const onPageHide = (event?: PageTransitionEvent) => {
	// A bfcache (persisted) hide keeps the document alive with features still enabled, so the
	// forwarding listener must survive it — only a real unload detaches. The parameter is
	// optional only because development mode holds this handler as a `() => void` dep (it merely
	// unregisters it); as a pagehide listener the event is always supplied by the DOM.
	if (event && event.persisted) return;
	storage.onChanged.removeListener(storageListeners);
	document.documentElement.removeAttribute("yte-ready");
};
/**
 * Belt and braces with the pagehide gate: after a bfcache restore, re-ensure the listener is
 * attached. Remove-then-add is idempotent, so double registration is impossible whichever event
 * ordering the browser uses. Runs only when forwarding was enabled, so a page that never reached
 * readiness does not gain the listener here.
 */
const onPageShow = (event: PageTransitionEvent) => {
	if (!event.persisted || !storageForwardingEnabled) return;
	storage.onChanged.removeListener(storageListeners);
	storage.onChanged.addListener(storageListeners);
};
let storageForwardingEnabled = false;
const enableStorageForwarding = (): void => {
	if (storageForwardingEnabled) return;
	storageForwardingEnabled = true;
	storage.onChanged.addListener(storageListeners);
	window.addEventListener("pagehide", onPageHide);
	window.addEventListener("pageshow", onPageShow);
};
/**
 * Storage forwarding waits for the embedded instance to publish readiness
 * (DOM marker from the liveness module). pageLoaded remains a faster path.
 */
if (shouldInitializeContentScript) {
	void waitForReady(30000).then((ready) => {
		if (ready) {
			enableStorageForwarding();
			return undefined;
		}
		/**
		 * Loud on purpose. Before this warn, a refused page-world injection only surfaced as a
		 * dead page-side bridge 30 s later; production consoles must see the failure at once.
		 */
		console.warn(
			`[yte] waitForReady timed out after 30000 ms: document.documentElement never published ` +
				`the ${READY_ATTR} attribute, so the page-world embedded script is not running ` +
				`(injection was refused or the bundle threw). Storage forwarding stays disabled.`
		);
		return undefined;
	});

	// The dispatcher enables forwarding from its pageLoaded / test-write cases; index.ts owns the
	// registration because the forwarding block is this file's until slice 2 moves it out.
	registerStorageForwardingHooks({
		enable: enableStorageForwarding,
		isEnabled: () => storageForwardingEnabled
	});
	window.addEventListener("message", onWindowMessage);
}

/**
 * Content scripts are classic scripts (manifest), not ES modules. A dynamic import here
 * made Rolldown emit __vitePreload with `import.meta`, which throws in a classic script.
 * Start development mode with a static import instead; production tree-shakes the call.
 */
if (shouldInitializeContentScript && DEV_MODE) {
	startDevelopmentMode({
		defaultConfiguration,
		injectEmbeddedScript,
		onPageHide,
		onWindowMessage,
		scheduleEmbeddedScript,
		storage,
		storageListeners
	});
} else if (shouldInitializeContentScript) {
	scheduleEmbeddedScript();
}
