/**
 * On-demand InnerTube chunk: the heavy half of the Innertube client the per-tab embedded IIFE used to inline.
 *
 * The background injects this file with `chrome.scripting.executeScript({ world: "MAIN" })` the first time a document asks
 * for it (see `sendInnertubeLoadMessage` in `src/utils/messaging`), and it registers `window.__yteInnertube` — the
 * slot `src/utils/youtube/index.ts` creates the client through. Same MAIN world as the embedded script, so
 * `document.cookie` and `fetch` are the page's own: `Innertube.create` keeps its exact semantics by design.
 */
import { Innertube } from "youtubei.js/web";

import type { InnertubeFactory, InnertubeSlot } from "@/src/utils/youtube/index";

import { INNERTUBE_CHUNK_SLOT } from "@/src/utils/messaging";

const factory: InnertubeFactory = {
	create: (config) => Innertube.create(config)
};

(window as unknown as InnertubeSlot)[INNERTUBE_CHUNK_SLOT] = factory;
