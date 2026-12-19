import type { Nullable } from "@/src/types";

/**
 * The persistent date cache's write policy: bounded, and shaped.
 *
 * Every setState emits and persists the WHOLE state map (see featureStateManager), so the
 * cache's cost per fetch grows with its size unless something stops it. Entries are tiny
 * (~60 bytes: an 11-char video id and an ISO timestamp) and chrome.storage.local caps at
 * 10MB without unlimitedStorage, so quota is years away - but an uncapped map makes every
 * later write proportionally more expensive long before that, which is the real reason for
 * the cap rather than the quota itself.
 */

/** Entries kept: ~60 bytes each, so the ceiling is ~120KB of state per write. */
export const MAX_CACHED_DATES = 2_000;

/** Upload dates arrive from Innertube as ISO 8601; anything else is not worth a cache slot. */
const UPLOAD_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}/;

/**
 * Insert (or refresh) one entry and evict past the cap. Writes only ever ADD new ids -
 * already-cached ids are skipped upstream - so object insertion order is fetch order and the
 * first keys are the oldest; evicting from the front is FIFO. (A rare all-digit video id
 * sorts differently among string keys, which can shuffle eviction order for that one entry
 * without ever breaking the bound itself.)
 */
export function boundedCacheWrite(
	prev: Record<string, string>,
	videoId: string,
	iso: string
): Record<string, string> {
	const next = { ...prev, [videoId]: iso };
	// Evict from the front until the cap holds. The count comes from the LIVE object each
	// pass's bound was computed against, never from a shrinking check on a snapshot - comparing
	// a fixed snapshot length in the condition spins forever (Object.keys returns an array whose
	// length the deletes below cannot change).
	const keys = Object.keys(next);
	const excess = keys.length - MAX_CACHED_DATES;
	for (let i = 0; i < excess; i++) delete next[keys[i]];
	return next;
}

/** Whether a fetched value is a real upload date worth persisting. */
export function isUploadDate(value: Nullable<string>): value is string {
	return value !== null && UPLOAD_DATE_PATTERN.test(value);
}
