import type { Nullable } from "@/src/types";

import { subscribeToDomMutations } from "@/src/utils/dom/observers/domMutationBus";

const regexp: RegExp = new RegExp("(\\?|&)(si|feature|pp)=[^&]*", "g");
let removeClickCleanup: Nullable<() => void> = null;
let unsubscribeBus: Nullable<() => void> = null;
export function cleanSearchPage(url: string) {
	if (!url.match(/https?:\/\/(?:www\.)?youtube\.com\/results\?search\_query\=.+/gm)) return;
	// Only anchors can carry a /watch?v= href, so the full-document element scan collapses to the
	// anchors that could ever match — the same attribute rewrite over a fraction of the nodes.
	const watchLinks = document.querySelectorAll<HTMLAnchorElement>('a[href^="/watch?v="]');
	for (const link of watchLinks) {
		const href: Nullable<string> = link.getAttribute("href");
		if (href && href.match(/^\/watch\?v\=.+$/gm)) {
			link.setAttribute("href", href.replace(regexp, ""));
		}
	}
}

export function observeShareURLInput() {
	// Every share dialog brings its own #share-url input, and YouTube leaves closed dialogs in the DOM,
	// so each delivery cleans every input rather than caching one. The subscription stays armed until
	// removeObserver so a dialog YouTube renders lazily later is covered too.
	unsubscribeBus = subscribeToDomMutations("#share-url", () => cleanShareInputs(), {
		// The share input is nested inside the share dialog YouTube inserts, so the
		// descendant scan is required to find it.
		deep: true
	});
	// Dialogs populate their value when they open, which follows a user click; a property write is not
	// a DOM mutation, so one pass runs on the microtask after the click handlers have run.
	const cleanOnClick = () => queueMicrotask(cleanShareInputs);
	document.addEventListener("click", cleanOnClick, true);
	removeClickCleanup = () => document.removeEventListener("click", cleanOnClick, true);
}

export function removeObserver() {
	unsubscribeBus?.();
	unsubscribeBus = null;
	removeClickCleanup?.();
	removeClickCleanup = null;
}

/** Cleans every share dialog input in one pass — the re-check the 50 ms poll used to repeat, event-driven. */
function cleanShareInputs() {
	for (const shareInput of document.querySelectorAll<HTMLInputElement>("#share-url")) {
		if (!shareInput.value.match(regexp)) continue;
		shareInput.value = cleanUrl(shareInput.value);
	}
}
function cleanUrl(url: string): string {
	return url.replace(regexp, "");
}
