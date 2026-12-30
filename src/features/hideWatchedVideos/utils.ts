import type { Nullable } from "@/src/types";

import { getVideoIdFromHref } from "@/src/utils/url";

import { PROGRESS_BAR_SELECTOR } from "./constants";

/** The default threshold: only effectively finished videos are hidden unless the user lowers it. */
export const DEFAULT_MIN_WATCHED_PERCENT = 95;
/** Default for the shown-times rule: off. Enabling it is a deliberate, separate choice. */
export const DEFAULT_SHOWN_THRESHOLD = 0;
/**
 * Cap on persisted shown-count entries. Counts are keyed by video id and pruned oldest-first
 * (insertion order, refreshed on increment) so a long-lived profile cannot grow the record
 * without bound.
 */
export const SHOWN_COUNTS_CAP = 1000;

/** A progress bar element, narrowed to the members the percent read uses (keeps unit tests DOM-free). */
export type ProgressBarElement = {
	getBoundingClientRect: () => { width: number };
	parentElement: Nullable<{ getBoundingClientRect: () => { width: number } }>;
	style: { width: string };
};

/** Per-video impression counts persisted in feature state. */
export type ShownCounts = Record<string, number>;

/** A video link inside a card, narrowed to the members the id read uses (keeps unit tests DOM-free). */
export type VideoLinkElement = {
	getAttribute: (name: string) => Nullable<string>;
};

/** The video id a card links to, from its first watch link, or null when it carries none. */
export function getContainerVideoId(container: {
	querySelectorAll: (selector: string) => Iterable<VideoLinkElement>;
}): Nullable<string> {
	for (const link of container.querySelectorAll("a[href]")) {
		const videoId = getVideoIdFromHref(link.getAttribute("href"));
		if (videoId) return videoId;
	}
	return null;
}

/**
 * The highest watched percent among a container's progress bars, or null when it carries none.
 * A feed card holds at most one video, so the maximum is the card's own percent; taking the max
 * keeps a stray nested bar from masking the card's real one.
 */
export function getContainerWatchedPercent(container: ParentNode): Nullable<number> {
	let highest: Nullable<number> = null;
	for (const bar of container.querySelectorAll<HTMLElement>(PROGRESS_BAR_SELECTOR)) {
		const percent = progressPercentFromBar(bar);
		if (percent !== null && (highest === null || percent > highest)) highest = percent;
	}
	return highest;
}

/**
 * Returns a copy of `counts` with `videoId` incremented, its recency refreshed, and the
 * oldest entries pruned past the cap. Pure: the caller decides when to persist.
 */
export function incrementShownCount(counts: ShownCounts, videoId: string): ShownCounts {
	const next: ShownCounts = { ...counts };
	delete next[videoId];
	next[videoId] = (counts[videoId] ?? 0) + 1;
	for (const key of Object.keys(next)) {
		if (Object.keys(next).length <= SHOWN_COUNTS_CAP) break;
		delete next[key];
	}
	return next;
}

/** Whether a player-response microformat category is Music (the uploader-declared category). */
export function isMusicCategory(category: Nullable<string>): boolean {
	return category?.trim() === "Music";
}

/** Clamps a configured threshold into the 0-100 range the progress bar reports; NaN falls back to the default. */
export function normalizeMinWatchedPercent(value: number): number {
	if (!Number.isFinite(value)) return DEFAULT_MIN_WATCHED_PERCENT;
	return Math.min(100, Math.max(0, value));
}

/** Clamps a configured shown-times threshold; 0 disables the rule. NaN falls back to the default. */
export function normalizeShownThreshold(value: number): number {
	if (!Number.isFinite(value)) return DEFAULT_SHOWN_THRESHOLD;
	return Math.min(1000, Math.max(0, Math.trunc(value)));
}

/**
 * Parses a progress bar's inline width (`"42%"`) into a percent. YouTube renders the bar with an
 * explicit percent width, so anything else (a pixel width, an empty style) cannot be read as a
 * watched percent and yields null instead of a guess.
 */
export function parseProgressPercent(width: string): Nullable<number> {
	const match = width.trim().match(/^([0-9]*\.?[0-9]+)%$/);
	if (!match) return null;
	const percent = Number(match[1]);
	if (!Number.isFinite(percent)) return null;
	return Math.min(100, Math.max(0, percent));
}

/**
 * The watched percent one progress bar reports. The inline percent width is authoritative; the
 * rendered-width ratio is only a fallback for a bar whose width was set without a percent.
 */
export function progressPercentFromBar(bar: ProgressBarElement): Nullable<number> {
	const inlinePercent = parseProgressPercent(bar.style.width);
	if (inlinePercent !== null) return inlinePercent;
	const { width: barWidth } = bar.getBoundingClientRect();
	const trackWidth = bar.parentElement?.getBoundingClientRect().width ?? 0;
	if (barWidth <= 0 || trackWidth <= 0) return null;
	return Math.min(100, Math.max(0, (barWidth / trackWidth) * 100));
}

/** Returns `counts` without `videoId` (the same record when it was never counted). */
export function removeShownCount(counts: ShownCounts, videoId: string): ShownCounts {
	if (!(videoId in counts)) return counts;
	const next: ShownCounts = { ...counts };
	delete next[videoId];
	return next;
}
