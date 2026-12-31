import "./index.css";

import type { configuration, Nullable } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { createTrailingThrottle } from "@/src/utils/async";
import {
	subscribeToDomMutations,
	type UnsubscribeFromDomMutations
} from "@/src/utils/dom/observers/domMutationBus";
import { getInnertubeClient } from "@/src/utils/youtube";

import { HIDDEN_ATTRIBUTE } from "./constants";
import { metadata } from "./index.metadata";
import {
	DEFAULT_MIN_WATCHED_PERCENT,
	DEFAULT_SHOWN_THRESHOLD,
	getContainerVideoId,
	getContainerWatchedPercent,
	incrementShownCount,
	isMusicCategory,
	normalizeMinWatchedPercent,
	normalizeShownThreshold,
	removeShownCount,
	type ShownCounts
} from "./utils";

type HideWatchedVideosConfiguration = configuration["hideWatchedVideos"];

/**
 * The feed cards that can carry a thumbnail progress bar: rich items on home and subscriptions,
 * compact renderers in watch-page recommendation lists, and lockups where YouTube renders them
 * without a rich-item wrapper. Search and channel pages are deliberately not in the feature's
 * page dependencies: someone searching, or browsing a channel, must still be able to find a
 * video they already watched. The video/grid renderer selectors stay listed harmlessly for
 * card shapes the included pages can still render (e.g. grid views). A lockup nested in a
 * rich item is read through its outer card by the full sweep; marking both is harmless because
 * the restore sweep removes every mark.
 */
const VIDEO_CONTAINER_SELECTOR =
	"ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, yt-lockup-view-model";
const SCAN_THROTTLE_MS = 150;
/**
 * One full-document sweep this long after the subscriptions go live: mutations that predate them
 * never reach the bus and would otherwise leave already-rendered cards visible.
 */
const DEFERRED_SCAN_DELAY_MS = 2000;
/** How long impression increments wait before one batched state write. */
const PERSIST_DELAY_MS = 800;
/** A card counts as shown once half of it is in the viewport. */
const VISIBILITY_THRESHOLD = 0.5;

// Any element that is, or lives inside, a video container. Used to scope bus subscriptions
// so deliveries only fire for mutations the scan cares about.
const observedSelector = VIDEO_CONTAINER_SELECTOR.split(", ")
	.flatMap((selector) => [selector, `${selector} *`])
	.join(", ");

let minWatchedPercent = DEFAULT_MIN_WATCHED_PERCENT;
let shownThreshold = DEFAULT_SHOWN_THRESHOLD;
let excludeMusicVideos = true;
/**
 * Session cache of videoId -> isMusic, resolved only for videos a hide rule would hide, so the
 * Innertube fetch count stays at the handful of candidates per feed rather than per card.
 * Failures are remembered separately and treated as not-music: hiding still works if the
 * category lookup is unavailable.
 */
const musicCache = new Map<string, boolean>();
const musicFetchInFlight = new Set<string>();
const musicFetchFailed = new Set<string>();
/** Cards waiting on a category answer, reprocessed when it lands. */
const pendingMusicContainers = new Map<string, Set<HTMLElement>>();
let unsubscribeContainerBus: Nullable<UnsubscribeFromDomMutations> = null;
let unsubscribeAttributeBus: Nullable<UnsubscribeFromDomMutations> = null;
let visibilityObserver: Nullable<IntersectionObserver> = null;
let clickAbort: Nullable<AbortController> = null;
let persistTimer: Nullable<number> = null;
/** Impressions not yet flushed to feature state, batched over a short window. */
const pendingIncrements = new Map<string, number>();
/**
 * The video id each element was last counted for. YouTube recycles feed elements for different
 * videos, so an element already counted for another id counts again for the new one; the same
 * element re-shown for the same video within a page lifetime (scroll away and back) does not
 * double-count.
 */
let countedByElement = new WeakMap<HTMLElement, string>();
/** Handle of the single deferred full sweep armed by {@link startObserving}. */
let deferredScanHandle: Nullable<number> = null;
/** Containers the mutation bus delivered since the last throttled run, drained instead of a document query. */
const pendingContainers = new Set<HTMLElement>();
/** A whole-document sweep is owed (startup, navigation, a threshold change) and supersedes the pending set. */
let pendingFullScan = false;

export default createFeature({
	...metadata,
	onConfigChange: (config) => {
		/**
		 * The registry hands config changes to disabled features as well. Acting on one here would
		 * hide cards on a page the feature is off for; the next enable picks the value up.
		 */
		if (!config.enabled) return;
		syncConfig(config);
		queueFullScan();
	},
	onDisable: () => {
		stopObserving();
		restoreAll();
	},
	onEnable: (config) => {
		syncConfig(config);
		startObserving();
		queueFullScan();
	},
	onNavigate: () => {
		if (unsubscribeContainerBus) queueFullScan();
	},
	persistState: true,
	state: { shownCounts: {} }
});

/** Counts one impression of the card's current video, once per element per video id. */
function countImpression(container: HTMLElement) {
	const videoId = getContainerVideoId(container);
	if (!videoId || countedByElement.get(container) === videoId) return;
	countedByElement.set(container, videoId);
	pendingIncrements.set(videoId, (pendingIncrements.get(videoId) ?? 0) + 1);
	schedulePersist();
	processContainer(container);
}

/** Effective shown count for a video, including impressions not yet flushed to state. */
function effectiveShownCount(videoId: string): number {
	return (readShownCounts()[videoId] ?? 0) + (pendingIncrements.get(videoId) ?? 0);
}

async function fetchIsMusic(videoId: string) {
	if (musicFetchInFlight.has(videoId) || musicFetchFailed.has(videoId)) return;
	musicFetchInFlight.add(videoId);
	try {
		const client = await getInnertubeClient();
		const info = await client.getInfo(videoId);
		musicCache.set(videoId, isMusicCategory(info.basic_info?.category ?? null));
	} catch {
		musicFetchFailed.add(videoId);
	} finally {
		musicFetchInFlight.delete(videoId);
		const waiting = pendingMusicContainers.get(videoId);
		pendingMusicContainers.delete(videoId);
		for (const container of waiting ?? []) {
			if (container.isConnected) processContainer(container);
		}
	}
}

/**
 * Writes the batched increments into the latest state in one update. The updater merges into
 * whatever state is current, so a reset that landed in the batching window is honored for
 * everything except the handful of impressions gathered inside that window.
 */
function flushPendingCounts() {
	if (pendingIncrements.size === 0) return;
	const increments = new Map(pendingIncrements);
	pendingIncrements.clear();
	try {
		registry.getStateAPI("hideWatchedVideos").setState((prev) => {
			let counts = prev.shownCounts ?? {};
			for (const [videoId, times] of increments) {
				for (let i = 0; i < times; i++) counts = incrementShownCount(counts, videoId);
			}
			return { shownCounts: counts };
		});
	} catch {
		// State not initialized (feature torn down mid-flush): the counters simply restart.
	}
}

/** Clicking a card is engagement: its shown count is forgotten before navigation completes. */
function handleContainerClick(event: Event) {
	const container = (event.target as Nullable<Element>)?.closest(VIDEO_CONTAINER_SELECTOR);
	if (!container) return;
	const videoId = getContainerVideoId(container);
	if (videoId) pruneShownCount(videoId);
}

function handleImpressions(entries: IntersectionObserverEntry[]) {
	for (const entry of entries) {
		if (entry.isIntersecting) countImpression(entry.target as HTMLElement);
	}
}

function processContainer(container: HTMLElement) {
	const percent = getContainerWatchedPercent(container);
	const videoId = getContainerVideoId(container);
	const watchedHidden = percent !== null && percent >= minWatchedPercent;
	// Any progress bar means the user engaged with this video: its shown count is pruned and
	// the shown-times rule stops applying to it (the false-positive guard).
	if (percent !== null && videoId) pruneShownCount(videoId);
	const shownHidden =
		!watchedHidden &&
		percent === null &&
		shownThreshold > 0 &&
		videoId !== null &&
		effectiveShownCount(videoId) >= shownThreshold;
	if ((watchedHidden || shownHidden) && videoId && excludeMusicVideos) {
		const exemption = resolveMusicExemption(videoId, container);
		if (exemption !== "hide") {
			container.removeAttribute(HIDDEN_ATTRIBUTE);
			return;
		}
	}
	if (watchedHidden || shownHidden) {
		container.setAttribute(HIDDEN_ATTRIBUTE, "");
	} else {
		container.removeAttribute(HIDDEN_ATTRIBUTE);
	}
	// Only unwatched cards can still earn impressions; hidden ones gain nothing by counting.
	if (shownThreshold > 0 && videoId && percent === null && !shownHidden) {
		visibilityObserver?.observe(container);
	}
}

/** Forgets a video's shown count now: clicking it or starting to watch it always wins over the counter. */
function pruneShownCount(videoId: string) {
	pendingIncrements.delete(videoId);
	if (!(videoId in readShownCounts())) return;
	try {
		registry
			.getStateAPI("hideWatchedVideos")
			.setState((prev) => ({ shownCounts: removeShownCount(prev.shownCounts ?? {}, videoId) }));
	} catch {
		// State not initialized: nothing to prune.
	}
}

/** Queues the containers the mutation bus just delivered instead of re-querying the document. */
function queueDeliveredContainers(elements: Element[]): void {
	for (const element of elements) {
		// Every container the element lives in, not only the nearest: a card nested inside another
		// card has to be rescanned too, which is what the document-wide sweep this replaces did.
		for (let node: Nullable<Element> = element; node; node = node.parentElement) {
			if (node instanceof HTMLElement && node.matches(VIDEO_CONTAINER_SELECTOR)) {
				pendingContainers.add(node);
			}
		}
	}
	scanThrottle.schedule();
}

/** Owes the next throttled run a whole-document sweep: startup, navigation or a threshold change. */
function queueFullScan(): void {
	pendingFullScan = true;
	scanThrottle.schedule();
}

/** The persisted shown counts, read fresh on every decision so a settings-page reset applies immediately. */
function readShownCounts(): ShownCounts {
	try {
		return registry.getStateAPI("hideWatchedVideos").getState().shownCounts ?? {};
	} catch {
		return {};
	}
}

/**
 * Resolves the Music exemption for one would-hide video: known music stays visible, known
 * non-music (or a failed lookup) hides, unknown stays visible while the category fetch runs.
 */
function resolveMusicExemption(
	videoId: string,
	container: HTMLElement
): "exempt" | "hide" | "pending" {
	const known = musicCache.get(videoId);
	if (known === true) return "exempt";
	if (known === false || musicFetchFailed.has(videoId)) return "hide";
	let waiting = pendingMusicContainers.get(videoId);
	if (!waiting) {
		waiting = new Set();
		pendingMusicContainers.set(videoId, waiting);
	}
	waiting.add(container);
	void fetchIsMusic(videoId);
	return "pending";
}

function restoreAll() {
	for (const container of document.querySelectorAll<HTMLElement>(`[${HIDDEN_ATTRIBUTE}]`)) {
		container.removeAttribute(HIDDEN_ATTRIBUTE);
	}
}

/** Runs the queued work: a whole-document sweep when one is owed, otherwise only the delivered containers. */
function runScheduledScan() {
	if (pendingFullScan) {
		pendingFullScan = false;
		pendingContainers.clear();
		scanDocument();
		return;
	}
	for (const container of pendingContainers) {
		// A card that left the document before the throttle fired is one this sweep would not have seen.
		if (container.isConnected) processContainer(container);
	}
	pendingContainers.clear();
}

/** The only document-wide container query; it runs for a startup/navigation sweep, never per mutation. */
function scanDocument() {
	for (const container of document.querySelectorAll<HTMLElement>(VIDEO_CONTAINER_SELECTOR)) {
		processContainer(container);
	}
}

function schedulePersist() {
	if (persistTimer !== null) return;
	persistTimer = window.setTimeout(() => {
		persistTimer = null;
		flushPendingCounts();
	}, PERSIST_DELAY_MS);
}

// Throttle rather than debounce: a steady stream of mutations must not postpone the scan forever.
const scanThrottle = createTrailingThrottle(runScheduledScan, SCAN_THROTTLE_MS);

function startObserving() {
	if (unsubscribeContainerBus) return;
	visibilityObserver = new IntersectionObserver(handleImpressions, {
		threshold: VISIBILITY_THRESHOLD
	});
	clickAbort = new AbortController();
	document.addEventListener("click", handleContainerClick, {
		capture: true,
		signal: clickAbort.signal
	});
	unsubscribeContainerBus = subscribeToDomMutations(observedSelector, queueDeliveredContainers);
	// YouTube sets a progress bar's width after the card renders, so style mutations inside a
	// container re-queue it; without this the first sweep would read a bar that has no width yet.
	unsubscribeAttributeBus = subscribeToDomMutations(observedSelector, queueDeliveredContainers, {
		attributeFilter: ["style"]
	});
	// Mutations that predate these subscriptions never reach the bus, so sweep once after the page
	// has settled; the enable sweep alone can race the feed's own rendering.
	deferredScanHandle = window.setTimeout(() => {
		deferredScanHandle = null;
		queueFullScan();
	}, DEFERRED_SCAN_DELAY_MS);
}

function stopObserving() {
	pendingMusicContainers.clear();
	flushPendingCounts();
	if (persistTimer !== null) {
		window.clearTimeout(persistTimer);
		persistTimer = null;
	}
	visibilityObserver?.disconnect();
	visibilityObserver = null;
	countedByElement = new WeakMap();
	clickAbort?.abort();
	clickAbort = null;
	unsubscribeContainerBus?.();
	unsubscribeContainerBus = null;
	unsubscribeAttributeBus?.();
	unsubscribeAttributeBus = null;
	scanThrottle.cancel();
	pendingContainers.clear();
	pendingFullScan = false;
	if (deferredScanHandle !== null) {
		window.clearTimeout(deferredScanHandle);
		deferredScanHandle = null;
	}
}

function syncConfig({
	excludeMusicVideos: excludeMusic,
	minWatchedPercent: percent,
	shownThreshold: shown
}: HideWatchedVideosConfiguration) {
	minWatchedPercent = normalizeMinWatchedPercent(percent);
	shownThreshold = normalizeShownThreshold(shown);
	excludeMusicVideos = excludeMusic;
}
