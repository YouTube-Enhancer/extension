import type { FeatureStateAPI } from "@/src/features/_registry/types";
import type { Nullable } from "@/src/types";
import type { UnsubscribeFromDomMutations } from "@/src/utils/dom/observers/domMutationBus";

import { subscribeToDomMutations } from "@/src/utils/dom/observers/domMutationBus";
import { getInnertubeClient } from "@/src/utils/youtube";

import { boundedCacheWrite, isUploadDate } from "./cache";

/**
 * Shows the exact upload date in place of the relative date ("2mo ago") on the watch family's
 * info line and on video cards across the pages the metadata targets (home, search, channel,
 * subscriptions, playlists, live/watch), restoring YouTube's own rendering on disable.
 *
 * Why this is built as hide-and-insert rather than a text replacement on the info line:
 *
 * - Source: the hidden tp-yt-paper-tooltip next to the info line ("129,056 views • Sep 25,
 *   2026 • Channel"). It carries the exact date in YouTube's own locale format, it is present
 *   without hovering, and probes confirmed it updates on SPA navigation while the
 *   <meta itemprop="uploadDate"> does NOT (stale after nav, fresh only on hard load). The date
 *   is the bullet-separated part that contains a 4-digit year.
 * - Target: the date lives in one of two layouts, chosen by YouTube per video. Static: a span
 *   in `#info` whose text is the whole relative date. Animated: `#date-text`, holding a
 *   yt-animated-rolling-number (digit strips whose textContent is "1234567890..." forever)
 *   plus a suffix leaf ("h ago"). Replacing text inside the animated layout would fight
 *   YouTube's digit-roll component, so the carrier is hidden with an attribute instead and
 *   our own span takes its slot. Views sit in the sibling `#view-count` and are never touched.
 * - Teardown only removes our span and the hide attribute; YouTube's text is never modified,
 *   so disable restores the page exactly as rendered (the keywordBlocklist restore pattern).
 *
 * Cards are the opposite story: grid surfaces carry NO absolute date anywhere (probes found 0
 * elements with an ISO date in title/data-tooltip-text, and no hover tooltip), so the date has
 * to be fetched. Card date spans are plain static text, so they take a direct text swap with
 * the original stashed for restore (the keywordBlocklist pattern). The fetch runs through the
 * extension's existing Innertube client (no API key), at low concurrency, and every date is
 * persisted in the feature's state: upload dates never change, so each video is fetched once
 * ever and later visits apply from cache instantly.
 *
 * New surfaces join through the two detection seams the feature uses: carrier detection,
 * which matches YouTube's English relative phrasing ("2mo ago") so a non-English UI leaves the
 * info line alone rather than guessing (card fetches are language-independent and do apply),
 * and CARD_HOST_SELECTOR, which names the card renderers that carry their relative date the
 * same way. A surface matching neither is left alone.
 */

/** The info line lives here, on watch and live pages. */
const SCOPE = "ytd-watch-info-text";
/** Animated layout's date container (views are the sibling `#view-count`). */
const DATE_CONTAINER = "#date-text";
/** Static layout's combined views/date line. */
const STATIC_LINE = "#info";
/** Pick tooltips by content: only the date tooltip has bullet separators AND a 4-digit year. */
const TOOLTIP_SELECTOR = "ytd-watch-metadata tp-yt-paper-tooltip #tooltip";
const UPLOAD_DATE_META = 'meta[itemprop="uploadDate"]';
/** Our hide marker on the info line; the rule lives in index.css. */
const HIDDEN_ATTR = "data-yte-upload-date-hidden";
/** Our marker on a card date span we replaced. */
const CARD_MARKER = "data-yte-exact-date";
/** Video-card hosts whose metadata line carries the relative date (home feed, watch sidebar). */
const CARD_HOST_SELECTOR =
	"yt-lockup-view-model, ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-playlist-video-renderer, ytd-list-video-renderer, ytd-channel-video-player-renderer";
/** Parallel getInfo calls: enough to fill a visible feed in seconds, few enough to stay polite. */
const MAX_CONCURRENT_FETCHES = 3;
/**
 * Per-session cap on uncached-card lookups (plan 040 Step 3). Justified by the 2026-12-23
 * probe: one 60s aggressive home-feed scroll issued 252 player requests / 36.59 MB on a fresh
 * profile (thresholds 100 / 5 MB) and 142 / 23.48 MB warm. 200 sits between those runs: a warm
 * minute of scrolling (~142) is never capped, while the fresh worst case runs out after ~48s of
 * that pace (200 of the measured 252) instead of fetching for as long as the user scrolls.
 * Past the cap, an uncached card simply keeps YouTube's relative date until the next page load;
 * cached dates cost nothing and always apply. "Session" means the page load, scoped like
 * `failedIds` - teardown does not reset it.
 */
export const MAX_SESSION_FETCHES = 200;

/** "2mo ago", "18h ago", "5 years ago", "Streamed 4y ago" - YouTube abbreviates units. */
export const RELATIVE_DATE_PATTERN = /^(?:Streamed\s+)?\d+\s*\S+\s+ago$/i;
const YEAR_PATTERN = /\b\d{4}\b/;
const BULLET = "\u2022";

const DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
	day: "numeric",
	month: "short",
	year: "numeric"
});
const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
	dateStyle: "medium",
	timeStyle: "short"
});

type Application = {
	/** The YouTube element we hid (either the `#date-text` container or the relative-date span). */
	carrier: HTMLElement;
	/** The gap appended after the date (non-breaking spaces) when the carrier had trailing space. */
	gap: string;
	/** The date text currently shown, so a new video's date updates the span in place. */
	source: string;
	/** The span we inserted with the exact date. */
	span: HTMLElement;
};

/** YouTube's own text of a card date span, kept so disable can put it back verbatim. */
type CardStash = {
	aria: Nullable<string>;
	text: string;
	title: Nullable<string>;
};

let applications: Application[] = [];
/** Unsubscribes the heal pass from the shared mutation bus; null while disabled. */
let unsubscribeHeal: Nullable<UnsubscribeFromDomMutations> = null;
/** Bound in onEnable; reads hydrate the persistent date cache, writes persist fetched dates. */
let stateApi: Nullable<FeatureStateAPI<"showExactUploadDate">> = null;
const cardStash = new Map<HTMLElement, CardStash>();
const inFlight = new Set<string>();
/** Session-scoped negative cache: a failed video is not retried until the next load. */
const failedIds = new Set<string>();
/** Lookups launched this session (page load, like `failedIds`); what spends `MAX_SESSION_FETCHES`. */
let sessionFetches = 0;
let fetchQueue: string[] = [];
/** Membership index for `fetchQueue`: `includes` is O(queue) and runs for every card of every scan. */
const fetchQueuedIds = new Set<string>();
let activeFetches = 0;
let cardScanScheduled = false;
/**
 * Card hosts the mutation bus's delivered elements belong to; the next scheduled scan consumes
 * them. Exported so the characterization tests can pin teardown's clear without a DOM.
 */
export const dirtyHosts = new Set<Element>();
/**
 * The backstop cadence for the narrowed scan (see `healCards`): every Nth scheduled scan walks
 * the whole document. The trade is one full O(cards x spans) pass per ~20 frames in exchange
 * for unknown YouTube layouts - a date span outside every host the bus reports - never silently
 * going unscanned. This is why the narrowed scan is only MED risk.
 */
const FULL_SWEEP_INTERVAL = 20;
/** Scans scheduled since enable; drives the backstop sweep. */
let scheduledScans = 0;
/** Set when the Innertube chunk itself fails; cached dates still apply, nothing new is asked. */
let pipelineBroken = false;

/** What one card's date handling does this scan; `cached` carries the date it applies. */
export type CardFetchDecision =
	| { iso: string; kind: "cached" }
	| { kind: "fetch" }
	| { kind: "skip" };

/**
 * The card hosts the delivered elements belong to: the element itself when it already is a
 * host, its nearest host ancestor otherwise; elements outside every host yield nothing.
 * Predicates are injected so the characterization tests can pin these decisions without a DOM
 * (the vitest runner has none), and the walk is `closest` (ancestor-only), never the O(subtree)
 * deep scan the bus docs forbid on broad selectors.
 */
export function collectDirtyHosts<T>(
	elements: Iterable<T>,
	isHost: (el: T) => boolean,
	closestHost: (el: T) => Nullable<T>
): Set<T> {
	const hosts = new Set<T>();
	for (const el of elements) {
		// A delivered element may be a host itself; checked first so that case stays explicit
		// (`closest` would find it too, but the rule reads better stated this way).
		const host = isHost(el) ? el : closestHost(el);
		if (host !== null) hosts.add(host);
	}
	return hosts;
}

/**
 * The pure decision behind the card scan's budget gate, pinned without a DOM (the vitest runner
 * has none): a cached date always applies - the budget gates only new lookups - an uncached one
 * fetches while the session's committed lookups (launched + queued) are under budget, and keeps
 * YouTube's relative text past it. `committedFetches` counts launched + queued so one scan
 * cannot overshoot by queueing faster than the pump launches; `budget` is a parameter so the
 * tests can reach the edge without manufacturing 200 fetches (production takes the default).
 */
export function decideCardFetch(
	cachedIso: Nullable<string>,
	committedFetches: number,
	budget: number = MAX_SESSION_FETCHES
): CardFetchDecision {
	if (cachedIso) return { iso: cachedIso, kind: "cached" };
	return { kind: committedFetches < budget ? "fetch" : "skip" };
}

export function setupExactDates(api?: FeatureStateAPI<"showExactUploadDate">): void {
	if (api) stateApi = api;
	if (unsubscribeHeal) return;
	heal();
	// Wake the heal pass from the shared bus rather than a private documentElement observer.
	// Shallow "*" matches each added element directly, which is the bus's cheap path - the docs
	// warn broad selectors must not opt into the O(subtree) deep scan, and this subscription
	// keeps that contract: the delivered elements are read, but only walked up to their nearest
	// card host (`closest`, ancestor-only), never scanned as subtrees. That is what lets
	// healCards narrow its scan to the hosts this mutation touched instead of re-reading every
	// card on the page each frame.
	// Removal-only batches do not wake it (the bus delivers added elements), and the next
	// addition re-runs the pass, which is when the dead-application prune matters anyway.
	unsubscribeHeal = subscribeToDomMutations("*", markDirtyHosts);
}

export function teardownExactDates(): void {
	unsubscribeHeal?.();
	unsubscribeHeal = null;
	for (const app of [...applications]) removeApplication(app);
	applications = [];
	restoreCardDates();
	// Pending work is dropped; a fetch already in flight lands in the cache on completion,
	// which is pure benefit for the next enable.
	fetchQueue = [];
	fetchQueuedIds.clear();
	// Same for the scan's dirty hosts: a re-enable starts from a clean slate instead of
	// scanning hosts marked for a page state that no longer exists.
	dirtyHosts.clear();
}

/**
 * Swap a card's relative date for the exact one, stashing YouTube's own text (and aria-label)
 * for restore. The hover title is always safe here: the date was fetched for this very video,
 * unlike the info line where the meta can be stale after an SPA navigation.
 */
function applyCardDate(span: HTMLElement, iso: string): void {
	const date = parseUploadDate(iso);
	if (!date) return;
	cardStash.set(span, {
		aria: span.getAttribute("aria-label"),
		text: span.textContent ?? "",
		title: span.getAttribute("title")
	});
	const exact = DATE_FORMATTER.format(date);
	span.textContent = exact;
	// Cards carry the long form in aria-label ("8 years ago"); keep the screen reader in sync.
	const aria = span.getAttribute("aria-label");
	if (aria && RELATIVE_DATE_PATTERN.test(aria.trim())) span.setAttribute("aria-label", exact);
	// A date-only value has no time of day to advertise, and its midnight would be a lie.
	if (!/^\d{4}-\d{2}-\d{2}$/.test(iso))
		span.setAttribute("title", DATE_TIME_FORMATTER.format(date));
	span.setAttribute(CARD_MARKER, "");
}

/**
 * Advertise the upload time in the hover title only when the meta provably describes the
 * displayed date: meta is fresh on hard load and stale after SPA navigation, and comparing
 * the formatted dates makes a stale (or locale-mismatched) meta fail the gate instead of
 * showing the wrong time.
 */
function applyTitle(span: HTMLElement): void {
	const content = document.querySelector(UPLOAD_DATE_META)?.getAttribute("content");
	const date = content ? new Date(content) : null;
	if (
		date &&
		!Number.isNaN(date.getTime()) &&
		DATE_FORMATTER.format(date) === (span.textContent ?? "").trim()
	)
		span.setAttribute("title", DATE_TIME_FORMATTER.format(date));
	else span.removeAttribute("title");
}

/** The persisted videoId -> ISO upload date map, hydrated from the feature's state. */
function cachedDates(): Record<string, string> {
	return stateApi?.getState()?.storage ?? {};
}

/** The card's video id, from the nearest card host's watch/shorts link. */
function extractVideoId(span: HTMLElement): Nullable<string> {
	const host = span.closest(CARD_HOST_SELECTOR);
	if (!host) return null;
	const href =
		host.querySelector('a[href*="watch?v="], a[href*="/shorts/"]')?.getAttribute("href") ?? "";
	return href.match(/[?&]v=([\w-]{6,})/)?.[1] ?? href.match(/\/shorts\/([\w-]{6,})/)?.[1] ?? null;
}

/** Fetch one video's upload date and persist it; failures poison only that video for this session. */
async function fetchUploadDate(videoId: string): Promise<void> {
	inFlight.add(videoId);
	try {
		const client = await getInnertubeClient();
		const info = await client.getInfo(videoId);
		const iso = info.basic_info?.upload_date ?? null;
		if (!isUploadDate(iso)) {
			failedIds.add(videoId);
			return;
		}
		stateApi?.setState((prev) => ({
			storage: boundedCacheWrite(prev?.storage ?? {}, videoId, iso)
		}));
		scheduleCardScan();
	} catch (error) {
		if (String(error).includes("Innertube chunk")) pipelineBroken = true;
		failedIds.add(videoId);
	} finally {
		inFlight.delete(videoId);
	}
}

/** The element currently displaying the date: animated container first, static span second. */
function findCarrier(scope: HTMLElement): Nullable<HTMLElement> {
	const animated = scope.querySelector<HTMLElement>(DATE_CONTAINER);
	if (animated && (animated.textContent ?? "").trim() && isVisible(animated)) return animated;
	const line = scope.querySelector<HTMLElement>(STATIC_LINE);
	if (line) {
		for (const el of line.querySelectorAll<HTMLElement>("span")) {
			const text = (el.textContent ?? "").trim();
			if (text && RELATIVE_DATE_PATTERN.test(text) && isVisible(el)) return el;
		}
	}
	return null;
}

/**
 * One healing pass, run on every DOM mutation batch: drop applications YouTube re-rendered
 * away, update the shown date when the tooltip changes (SPA navigation), cover the currently
 * visible date carrier exactly once, and schedule a card scan. Idempotent - inserting our
 * span is itself a mutation, and the next pass finds it covered and stops.
 */
function heal(): void {
	for (const app of [...applications]) {
		if (!app.carrier.isConnected || !app.span.isConnected) removeApplication(app);
	}
	const source = readDateText();
	if (source) {
		for (const app of applications) {
			if (app.source === source) continue;
			app.source = source;
			app.span.textContent = source + app.gap;
			applyTitle(app.span);
		}
		const scope = document.querySelector<HTMLElement>(SCOPE);
		if (scope) {
			const carrier = findCarrier(scope);
			if (carrier && !applications.some((app) => app.carrier === carrier)) {
				// The visible carrier changed (layout mode swap): hand the old one back first.
				for (const app of [...applications]) removeApplication(app);
				// YouTube's date text ends in trailing whitespace that reads as the gap before the
				// channel name (~7px on the animated layout; the static carrier has none and gets
				// its gap from a whitespace sibling node that stays put). Collapsible spaces at the
				// end of our span are stripped by white-space processing, so the same gap is
				// re-expressed as non-breaking spaces, which render at the same width.
				const gap = /\s$/.test(carrier.textContent ?? "") ? "\u00a0\u00a0" : "";
				const span = document.createElement("span");
				span.dir = "auto";
				span.textContent = source + gap;
				applyTitle(span);
				carrier.setAttribute(HIDDEN_ATTR, "");
				carrier.insertAdjacentElement("afterend", span);
				applications.push({ carrier, gap, source, span });
			}
		}
	}
	scheduleCardScan();
}

/**
 * Apply cached dates to the card hosts the mutation bus marked dirty, queueing the rest for
 * fetch. One scan per animation frame at most: the home feed mutates constantly and this runs
 * off every batch. The full-document walk survives only as the documented backstop.
 */
function healCards(): void {
	// A scan scheduled before teardown must not resurrect anything after disable.
	if (!unsubscribeHeal) return;
	for (const [el] of cardStash) if (!el.isConnected) cardStash.delete(el);
	const dates = cachedDates();
	let enqueued = false;
	// Snapshot the dirty hosts, then clear the set at scan start, so a host marked while this
	// scan runs is picked up by the next one instead of being lost.
	const dirty = [...dirtyHosts];
	dirtyHosts.clear();
	// Backstop: the dirty set only knows hosts whose elements the bus delivered, so a layout
	// variant that renders a date span outside every reported host would silently never be
	// scanned. Every FULL_SWEEP_INTERVAL-th scan walks the whole document as before, and so
	// does a scan with nothing dirty - that is the fetch-completion scan, which needs the whole
	// feed re-checked for the date that just arrived. The trade: one full pass per ~20 frames
	// keeps the safety valve hot for unknown YouTube layouts without paying it every frame.
	scheduledScans += 1;
	const hosts =
		scheduledScans % FULL_SWEEP_INTERVAL === 0 || dirty.length === 0
			? document.querySelectorAll(CARD_HOST_SELECTOR)
			: dirty;
	for (const host of hosts) {
		// A host the feed dropped between the mutation and this scan renders nothing anyway.
		if (!host.isConnected) continue;
		for (const span of host.querySelectorAll<HTMLElement>("span")) {
			if (span.hasAttribute(CARD_MARKER)) continue;
			const text = (span.textContent ?? "").trim();
			if (!text || !RELATIVE_DATE_PATTERN.test(text)) continue;
			const videoId = extractVideoId(span);
			if (!videoId) continue;
			// Destructured rather than indexed: the repo's lint rules require object destructuring
			// here, and the key is per-card anyway.
			const { [videoId]: iso } = dates;
			// Committed = launched + queued, so admission cannot overshoot the budget within one
			// scan (the pump runs after this loop) and the queue never grows past the cap.
			const decision = decideCardFetch(iso ?? null, sessionFetches + fetchQueue.length);
			if (decision.kind === "cached") {
				// A date we already have costs nothing, so the budget never gates it.
				applyCardDate(span, decision.iso);
				continue;
			}
			// Past the session budget an uncached card keeps YouTube's relative text: no fetch,
			// no queue entry, nothing new asked for this session (no error either).
			if (decision.kind === "skip") continue;
			if (pipelineBroken || failedIds.has(videoId) || inFlight.has(videoId)) continue;
			// The Set answers membership; the array keeps pump order (a plain `includes` here
			// was O(queue) per uncached card of every scan).
			if (!fetchQueuedIds.has(videoId)) {
				fetchQueue.push(videoId);
				fetchQueuedIds.add(videoId);
				enqueued = true;
			}
		}
	}
	if (enqueued) pumpFetchQueue();
}

function isVisible(el: HTMLElement): boolean {
	return el.getClientRects().length > 0;
}

/** Bus callback: mark the card hosts the delivered elements live in, then wake the heal pass. */
function markDirtyHosts(elements: Element[]): void {
	for (const host of collectDirtyHosts(
		elements,
		(el) => el.matches(CARD_HOST_SELECTOR),
		(el) => el.closest(CARD_HOST_SELECTOR)
	)) {
		dirtyHosts.add(host);
	}
	heal();
}

/**
 * A date-only upload value parses as UTC midnight, which slides the calendar day backwards in
 * negative offsets; re-anchor those to local midnight so the displayed date cannot shift.
 */
function parseUploadDate(iso: string): Nullable<Date> {
	if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
		const date = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
		return Number.isNaN(date.getTime()) ? null : date;
	}
	const date = new Date(iso);
	return Number.isNaN(date.getTime()) ? null : date;
}

function pumpFetchQueue(): void {
	while (activeFetches < MAX_CONCURRENT_FETCHES && fetchQueue.length > 0) {
		const videoId = fetchQueue.shift();
		if (!videoId) break;
		fetchQueuedIds.delete(videoId);
		// The launch spends the budget the admission already counted: the queue entry leaves and
		// the launch arrives in one synchronous step, so committed (launched + queued) is stable
		// and the session can never launch more than MAX_SESSION_FETCHES lookups.
		sessionFetches++;
		activeFetches++;
		void fetchUploadDate(videoId).finally(() => {
			activeFetches--;
			pumpFetchQueue();
		});
	}
}

/** The exact date as YouTube itself writes it in the info line's tooltip, or null if absent. */
function readDateText(): Nullable<string> {
	for (const tooltip of document.querySelectorAll(TOOLTIP_SELECTOR)) {
		const text = (tooltip.textContent ?? "").replace(/\s+/g, " ").trim();
		if (!text.includes(BULLET) || !YEAR_PATTERN.test(text)) continue;
		const parts = text
			.split(BULLET)
			.map((part) => part.trim())
			.filter(Boolean);
		// Observed formats: "views • date • channel" and "views • date". The date is the
		// year-bearing part; prefer index 1 so a channel name containing a year cannot win.
		const date =
			parts.length >= 2 && YEAR_PATTERN.test(parts[1] ?? "")
				? parts[1]
				: parts.find((part) => YEAR_PATTERN.test(part));
		if (date) return date;
	}
	return null;
}

function removeApplication(app: Application): void {
	app.carrier.removeAttribute(HIDDEN_ATTR);
	app.span.remove();
	applications = applications.filter((entry) => entry !== app);
}

/** Put every card date span we replaced back to YouTube's own text, aria-label and title. */
function restoreCardDates(): void {
	for (const [el, stash] of cardStash) {
		if (!el.isConnected) continue;
		el.textContent = stash.text;
		if (stash.aria === null) el.removeAttribute("aria-label");
		else el.setAttribute("aria-label", stash.aria);
		if (stash.title === null) el.removeAttribute("title");
		else el.setAttribute("title", stash.title);
		el.removeAttribute(CARD_MARKER);
	}
	cardStash.clear();
}

function scheduleCardScan(): void {
	if (cardScanScheduled) return;
	cardScanScheduled = true;
	requestAnimationFrame(() => {
		cardScanScheduled = false;
		healCards();
	});
}

export { parseUploadDate };
