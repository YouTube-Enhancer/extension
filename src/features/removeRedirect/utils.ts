import type { Nullable } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import {
	subscribeToDomMutations,
	type UnsubscribeFromDomMutations
} from "@/src/utils/dom/observers/domMutationBus";

/** Matches the redirect-wrapped links the feature replaces with the URL they actually point at. */
export const REDIRECT_LINK_SELECTOR = 'a[href*="/redirect?"]';
const REDIRECT_PREFIX = "https://www.youtube.com/redirect?";
/** Owner name for the per-frame `load` listeners, so disable can drop them all in one call. */
const FEATURE_NAME = "removeRedirect";
/**
 * Per-frame `load` closures. The event manager de-duplicates callbacks per feature, not per target, so a
 * single shared handler would silently attach only to the first frame it is registered on; a unique
 * closure per frame keeps every tracked frame's listener live.
 */
const frameLoadHandlers = new Map<HTMLIFrameElement, () => void>();
/**
 * Per-frame mutation-bus subscriptions, each scoped to its frame's own message list. The shared
 * observer watches the top document's `document.body` and cannot see across a frame boundary, so a
 * frame document is only observable through the bus's `parent` option, which gives that subscriber
 * its own root observer inside the frame. The live chat iframe also navigates after its first load
 * (the chat app's hop to its real document), which strands a subscription on the dead document; the
 * frame `load` handler re-arms it on the new one.
 *
 * The chat frame's root is deliberately the message list (`#items`), never its `documentElement`
 * (#1536): an observer rooted at the chat document's `<html>` breaks YouTube's composer state
 * pipeline - with it present the input events still arrive and the text still lands, but
 * `#send-button` never loses its `hidden` attribute and Enter/Send do nothing; removing the
 * subscription heals the composer in place within ~200 ms (bisect-verified 2026-12-20). Chat
 * links only ever appear in messages, so the narrow root loses nothing but the composer. Every
 * other same-origin frame keeps the full-document root: the breakage belongs to YouTube's chat
 * app, and generic frames (test iframes, embeds) have never shown it.
 */
const frameSubscriptions = new Map<
	HTMLIFrameElement,
	{
		document: Document;
		/** Chat roots only: watches the root's parent so a re-stamped `#items` triggers re-entry. */
		parentObserver: Nullable<MutationObserver>;
		root: Element;
		unsubscribe: UnsubscribeFromDomMutations;
	}
>();
/** Where chat links actually appear: the message list container. */
const MESSAGE_LIST_SELECTOR = "#items";
/**
 * Retries while the chat app boots: the message list only exists after the app renders, which
 * happens after the frame's `load` event. One loop per frame, bounded so a frame whose app never
 * boots (chat disabled) does not poll forever.
 */
const frameRootRetries = new Map<
	HTMLIFrameElement,
	{ attempts: number; timer?: ReturnType<typeof setTimeout> }
>();
const ROOT_RETRY_MS = 500;
const ROOT_RETRY_LIMIT = 60;
let unsubscribeFramesBus: Nullable<UnsubscribeFromDomMutations> = null;

/**
 * Unwraps the redirect links already inside every frame on the page, then arms one subscription per frame
 * document so links that arrive later (a live chat message containing a URL) are unwrapped as they land.
 * Frames need this because the embedded script never runs in them (it bails when `window.self !== window.top`),
 * so no other part of the extension can reach the chat document from the top-level script.
 */
export function attachFrameUnwrapping(): void {
	scanFrames();
	if (unsubscribeFramesBus) return;
	// Frames nest inside whatever YouTube inserts (the chat iframe sits inside ytd-live-chat-frame), so the
	// subtree scan is what finds them. Iframes are rare compared to links, so unlike a broad `[href]`
	// subscription the delivery volume here stays low even with the deep scan enabled.
	unsubscribeFramesBus = subscribeToDomMutations("iframe", handleFramesAdded, { deep: true });
}

/** Stops watching for frames and drops every per-frame subscription and load listener. */
export function detachFrameUnwrapping(): void {
	unsubscribeFramesBus?.();
	unsubscribeFramesBus = null;
	for (const frame of [...frameRootRetries.keys()]) clearRootRetry(frame);
	for (const { parentObserver, unsubscribe } of frameSubscriptions.values()) {
		unsubscribe();
		// The parent watches die with their subscriptions here too, or a disabled feature
		// would keep re-arming entries nobody reads anymore.
		parentObserver?.disconnect();
	}
	frameSubscriptions.clear();
	frameLoadHandlers.clear();
	eventManager.removeEventListeners(FEATURE_NAME);
}

/** Mutation-bus callback: unwrap each delivered match. */
export function unwrapRedirectElements(elements: Element[]): void {
	for (const el of elements) unwrapRedirect(el);
}

/** Unwrap every redirect link already present under `root`, which may be a document or an element. */
export function unwrapRedirectsIn(root: ParentNode): void {
	root.querySelectorAll(REDIRECT_LINK_SELECTOR).forEach(unwrapRedirect);
}

function attachFrame(frame: HTMLIFrameElement): void {
	if (!frameLoadHandlers.has(frame)) {
		const handler = () => {
			// The frame's document may be new (the first real load after about:blank, or a navigation):
			// unwrap what is already in it and move the subscription over from the document it replaces.
			processFrameDocument(frame);
		};
		frameLoadHandlers.set(frame, handler);
		eventManager.addEventListener(frame, "load", handler, FEATURE_NAME);
	}
	processFrameDocument(frame);
}

function clearRootRetry(frame: HTMLIFrameElement): void {
	const state = frameRootRetries.get(frame);
	if (!state) return;
	clearTimeout(state.timer);
	frameRootRetries.delete(frame);
}

function dropFrameSubscription(frame: HTMLIFrameElement): void {
	clearRootRetry(frame);
	const existing = frameSubscriptions.get(frame);
	if (!existing) return;
	existing.unsubscribe();
	// Teardown stays total: the parent watch goes with the subscription it was armed for,
	// or a replaced frame's observer would pin its dead document (leaks here are forever).
	existing.parentObserver?.disconnect();
	existing.parentObserver = null;
	frameSubscriptions.delete(frame);
}

function ensureFrameSubscription(frame: HTMLIFrameElement, frameDocument: Document): void {
	const existing = frameSubscriptions.get(frame);
	// Re-subscribe when the document changed or when the message list was re-stamped under us.
	if (existing?.document === frameDocument && frameDocument.contains(existing.root)) return;
	// Chat documents get the composer-safe narrow root (#1536); every other frame observes its
	// whole document exactly as this feature always has.
	const chatRooted = isChatDocument(frameDocument);
	const root = chatRooted
		? frameDocument.querySelector(MESSAGE_LIST_SELECTOR)
		: frameDocument.documentElement;
	if (!root) {
		// The chat app renders after the frame's load event; poll until the list exists.
		scheduleRootRetry(frame, frameDocument);
		return;
	}
	clearRootRetry(frame);
	existing?.unsubscribe();
	// The previous root's parent watch dies with the subscription it was armed for; the new
	// one below is armed against the new root's parent.
	existing?.parentObserver?.disconnect();
	const unsubscribe = subscribeToDomMutations(REDIRECT_LINK_SELECTOR, unwrapRedirectElements, {
		deep: true,
		parent: root
	});
	/**
	 * Chat roots only, and only here: an observer rooted at `#items` cannot see `#items` being
	 * replaced (chat mode switch, reconnect rebuild), so the detached root would go silent with
	 * no callback to trigger re-entry - watch the root's parent instead. childList without
	 * subtree: only the list's replacement (a direct child of that parent) counts, so chat
	 * messages never wake it and this observer never calls `unwrapRedirectElements`; the
	 * callback only re-runs `ensureFrameSubscription`, whose `frameDocument.contains` check
	 * then fails and re-subscribes to the new `#items` (the unsubscribe/resubscribe path is
	 * already idempotent). Non-chat frames keep zero extra observers, and a chat root with no
	 * parent (nothing to watch) falls back to today's behavior - the frame `load` handler and
	 * the frames bus still re-enter on their own schedule.
	 */
	let parentObserver: Nullable<MutationObserver> = null;
	const { parentElement: parent } = root;
	if (chatRooted && parent) {
		parentObserver = new MutationObserver(() => ensureFrameSubscription(frame, frameDocument));
		parentObserver.observe(parent, { childList: true });
	}
	frameSubscriptions.set(frame, { document: frameDocument, parentObserver, root, unsubscribe });
}

function getFrameDocument(frame: HTMLIFrameElement): Nullable<Document> {
	try {
		// Same-origin frames (the live chat iframe) expose their document; cross-origin ones read as null.
		return frame.contentDocument;
	} catch {
		return null;
	}
}

function handleFramesAdded(elements: Element[]): void {
	pruneFrames();
	for (const element of elements) {
		if (element instanceof HTMLIFrameElement) attachFrame(element);
	}
}

/**
 * The live chat document and its popout/replay variants - the one document where a
 * document-element observer breaks the composer (#1536). Read from the document's own URL, not
 * the iframe's `src` attribute: the docked chat frame reaches its live_chat URL without the
 * attribute ever carrying it (bisect run 2026-12-20 showed the attribute check missing the
 * chat frame entirely, which silently restored the document-element root and the bug).
 */
function isChatDocument(frameDocument: Document): boolean {
	return frameDocument.location.href.includes("live_chat");
}

function processFrameDocument(frame: HTMLIFrameElement): void {
	const frameDocument = getFrameDocument(frame);
	if (!frameDocument) {
		// The frame now sits behind an origin we cannot read (an ad slot). Release what is held on the
		// document it navigated away from instead of pinning a dead one until the feature is disabled.
		dropFrameSubscription(frame);
		return;
	}
	unwrapRedirectsIn(frameDocument);
	ensureFrameSubscription(frame, frameDocument);
}

/**
 * Drops subscriptions and load listeners for frames that have left the document. Without this, a long
 * session of SPA navigations would pin every replaced chat document in memory until the feature is disabled.
 */
function pruneFrames(): void {
	for (const frame of frameLoadHandlers.keys()) {
		if (frame.isConnected) continue;
		eventManager.removeEventListener(frame, "load", FEATURE_NAME);
		frameLoadHandlers.delete(frame);
		dropFrameSubscription(frame);
	}
}

function scanFrames(): void {
	pruneFrames();
	for (const frame of document.querySelectorAll("iframe")) attachFrame(frame);
}

function scheduleRootRetry(frame: HTMLIFrameElement, frameDocument: Document): void {
	if (frameRootRetries.has(frame)) return;
	const state: { attempts: number; timer?: ReturnType<typeof setTimeout> } = { attempts: 0 };
	frameRootRetries.set(frame, state);
	const tick = () => {
		const current = frameRootRetries.get(frame);
		if (!current) return;
		// Stop when the frame left the page or navigated to another document; the frame's own
		// load handler re-arms against the new document.
		if (!frame.isConnected || getFrameDocument(frame) !== frameDocument) {
			clearRootRetry(frame);
			return;
		}
		if (frameDocument.querySelector(MESSAGE_LIST_SELECTOR)) {
			clearRootRetry(frame);
			processFrameDocument(frame);
			return;
		}
		current.attempts += 1;
		if (current.attempts >= ROOT_RETRY_LIMIT) {
			clearRootRetry(frame);
			return;
		}
		current.timer = setTimeout(tick, ROOT_RETRY_MS);
	};
	state.timer = setTimeout(tick, ROOT_RETRY_MS);
}

function unwrapRedirect(el: Element): void {
	const href: Nullable<string> = el.getAttribute("href");
	if (!href || !href.startsWith(REDIRECT_PREFIX)) return;
	try {
		const url = new URL(href);
		const target = url.searchParams.get("q");
		if (!target) return;
		try {
			const targetUrl = new URL(target);
			if (targetUrl.protocol !== "http:" && targetUrl.protocol !== "https:") return;
		} catch {
			return; // not an absolute URL — leave the original redirect link alone
		}
		el.setAttribute("href", target);
	} catch {
		/* ignore malformed urls */
	}
}
