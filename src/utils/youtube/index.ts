/**
 * One lazy Innertube client for the whole extension, and the reads built on it. Use it for reads, and as the fallback
 * when YouTube's own command pipeline (src/utils/dom/nativeCommands.ts) is unavailable; prefer the pipeline for
 * writes.
 *
 * The client itself ships in an on-demand page-world chunk (`src/pages/innertube/index.ts`), so the per-tab embedded
 * IIFE no longer inlines youtubei.js: the first use asks the background to inject the chunk and then creates the
 * client through the slot the chunk publishes.
 */

import type { Innertube } from "youtubei.js/web";

import type { Nullable } from "@/src/types";

import { INNERTUBE_CHUNK_SLOT, sendInnertubeLoadMessage } from "@/src/utils/messaging";
import { findInObjectTree } from "@/src/utils/misc";

/** Budget for the background to inject the chunk and for its IIFE to publish the slot. */
const INNERTUBE_CHUNK_TIMEOUT_MS = 15_000;
/** Poll interval while waiting for the slot; the injection itself is a sub-100ms `executeScript`. */
const INNERTUBE_CHUNK_POLL_MS = 25;

let clientPromise: Nullable<ReturnType<typeof createInnertubeClient>> = null;

/**
 * The factory `src/pages/innertube/index.ts` registers on the page-world slot. Declared on the
 * consumer side and type-imported by the chunk, so the contract has one home and the type-only
 * import costs both bundles nothing at runtime.
 */
export type InnertubeFactory = {
	create(config?: { cookie?: string; fetch?: typeof fetch }): Promise<Innertube>;
};
/** The page-world slot shape; both ends of the contract type-import this. */
export type InnertubeSlot = { [INNERTUBE_CHUNK_SLOT]?: InnertubeFactory };

export function getInnertubeClient() {
	clientPromise ??= createInnertubeClient().catch((error) => {
		clientPromise = null;
		throw error;
	});
	return clientPromise;
}

export async function isVideoInPlaylist(videoId: string, playlistId: string): Promise<boolean> {
	const youtube = await getInnertubeClient();
	const response = await youtube.actions.execute("/playlist/get_add_to_playlist", {
		parse: false,
		videoIds: [videoId]
	});
	return (
		findInObjectTree(
			response.data,
			(node) => (node.playlistId === playlistId ? node.containsSelectedVideos === "ALL" : null),
			12
		) ?? false
	);
}

/**
 * youtubei.js signs its requests from the SAPISID cookie, but SAPISID (and __Secure-1PAPISID) went
 * httpOnly: `document.cookie` no longer carries them, so every innertube write went out unsigned and
 * YouTube answered with GFEEDBACK `logged_in: 0` — HTTP 200, no effect (Watch Later removals stopped
 * committing server-side; probed 2026-12-12). __Secure-3PAPISID keeps the same value and is still
 * readable from the page, so mirror it under the name the library looks for.
 */
function cookieWithSapisid(): string {
	const { cookie: cookies } = document;
	if (/(?:^|;\s*)SAPISID=/.test(cookies)) return cookies;
	const value = cookies.match(/(?:^|;\s*)(?:__Secure-3PAPISID|__Secure-1PAPISID)=([^;]+)/)?.[1];
	return value ? `${cookies}; SAPISID=${value}` : cookies;
}

async function createInnertubeClient() {
	// Same MAIN world as the chunk, so `document.cookie` and the page's own `fetch` keep the exact
	// semantics the inlined `Innertube.create` call had.
	const factory = readInnertubeFactory() ?? (await requestInnertubeFactory());
	return factory.create({
		cookie: cookieWithSapisid(),
		fetch: (...args) => fetch(...args)
	});
}

/** Reads the slot without waiting: `undefined` until the chunk has been injected and has run. */
function readInnertubeFactory(): InnertubeFactory | undefined {
	return (window as unknown as InnertubeSlot)[INNERTUBE_CHUNK_SLOT];
}

/**
 * Asks the background to inject the chunk (idempotent per document) and waits for the slot it publishes.
 * Polling rather than a reply: the window-message relay is fire-and-forget by design, and the slot
 * is the only signal that the IIFE has actually run in this document.
 */
async function requestInnertubeFactory(): Promise<InnertubeFactory> {
	sendInnertubeLoadMessage();
	const deadline = Date.now() + INNERTUBE_CHUNK_TIMEOUT_MS;
	for (;;) {
		const factory = readInnertubeFactory();
		if (factory) return factory;
		if (Date.now() >= deadline) {
			throw new Error(
				`[yte] the Innertube chunk never published ${INNERTUBE_CHUNK_SLOT} within ${INNERTUBE_CHUNK_TIMEOUT_MS} ms`
			);
		}
		await new Promise((resolve) => setTimeout(resolve, INNERTUBE_CHUNK_POLL_MS));
	}
}
