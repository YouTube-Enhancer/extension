import { describe, expect, test } from "vitest";

import {
	collectDirtyHosts,
	decideCardFetch,
	dirtyHosts,
	MAX_SESSION_FETCHES,
	parseUploadDate,
	RELATIVE_DATE_PATTERN,
	teardownExactDates
} from "./utils";

// Characterization pins for the extraction pipeline's pure decisions. DOM-shaped targets
// (`readDateText`'s tooltip scan, `extractVideoId`, `findCarrier`, `healCards`, `isVisible`)
// are out of this file: the vitest runner has no DOM environment and the plan's contract
// forbids a fake-global harness. They are recorded in the plan 012 NOTES instead.

describe("RELATIVE_DATE_PATTERN", () => {
	test("matches the relative-date phrasings the carrier scan looks for", () => {
		expect(RELATIVE_DATE_PATTERN.test("2mo ago")).toBe(true);
		expect(RELATIVE_DATE_PATTERN.test("18h ago")).toBe(true);
		expect(RELATIVE_DATE_PATTERN.test("5 years ago")).toBe(true);
		expect(RELATIVE_DATE_PATTERN.test("Streamed 4y ago")).toBe(true);
	});

	test("does not match views, empty text or an absolute date", () => {
		expect(RELATIVE_DATE_PATTERN.test("129,056 views")).toBe(false);
		expect(RELATIVE_DATE_PATTERN.test("")).toBe(false);
		expect(RELATIVE_DATE_PATTERN.test("Sep 25, 2026")).toBe(false);
	});
});

describe("parseUploadDate", () => {
	test("re-anchors a date-only value to local midnight so the day cannot shift", () => {
		const date = parseUploadDate("2026-09-25");
		expect(date).not.toBeNull();
		expect([date?.getFullYear(), date?.getMonth(), date?.getDate()]).toEqual([2026, 8, 25]);
		expect([date?.getHours(), date?.getMinutes(), date?.getSeconds()]).toEqual([0, 0, 0]);
	});

	test("parses a full ISO value as an instant", () => {
		const date = parseUploadDate("2026-09-25T07:35:58-07:00");
		expect(date).not.toBeNull();
		expect(date?.getTime()).toBe(new Date("2026-09-25T07:35:58-07:00").getTime());
	});

	test("rejects garbage", () => {
		expect(parseUploadDate("not a date")).toBeNull();
		expect(parseUploadDate("")).toBeNull();
		expect(parseUploadDate("14 years ago")).toBeNull();
	});

	test("SUSPECT: rolls an out-of-range calendar day over instead of rejecting it", () => {
		// SUSPECT: "2026-02-30" is not a real calendar date, yet the date-only path builds
		// `new Date(2026, 1, 30)`, which JavaScript rolls over to March 2. Only an Invalid
		// Date is rejected (`Number.isNaN(date.getTime())`), so this garbage slips through
		// the "rejected" gate with a shifted day. Pinned as today's behavior per the
		// characterization contract; not corrected here.
		const date = parseUploadDate("2026-02-30");
		expect([date?.getMonth(), date?.getDate()]).toEqual([2, 2]);
	});
});

describe("collectDirtyHosts", () => {
	// The narrowing rule behind healCards' dirty scan, pinned without a DOM (the vitest
	// runner has none): predicates are injected, so these cases are exactly what the
	// subscription wires up for CARD_HOST_SELECTOR - `matches` first, `closest` otherwise.
	type FakeNode = { host: FakeNode | null; id: string };
	const host: FakeNode = { host: null, id: "host" };
	const inside: FakeNode = { host, id: "inside" };
	const outside: FakeNode = { host: null, id: "outside" };
	const isHost = (el: FakeNode): boolean => el === host;
	// Deliberately answers null for the host itself: only the `matches`-first rule can mark a
	// delivered host, so a closest-first rewrite would fail the "marks itself" case below.
	const closestHost = (el: FakeNode): FakeNode | null => el.host;

	test("marks the card host a delivered element lives in", () => {
		expect(collectDirtyHosts([inside], isHost, closestHost)).toEqual(new Set([host]));
	});

	test("marks a delivered host itself", () => {
		expect(collectDirtyHosts([host], isHost, closestHost)).toEqual(new Set([host]));
	});

	test("ignores elements outside any host", () => {
		expect(collectDirtyHosts([outside], isHost, closestHost).size).toBe(0);
	});

	test("deduplicates when several delivered elements share a host", () => {
		expect(collectDirtyHosts([inside, host, inside], isHost, closestHost)).toEqual(new Set([host]));
	});
});

describe("dirty-host teardown", () => {
	test("teardown clears the set so a re-enable cannot scan stale hosts", () => {
		// Populated directly (the bus callback needs a real DOM to reach it); what is pinned
		// is teardown's clear, which runs even with no subscription armed.
		dirtyHosts.add({} as Element);
		expect(dirtyHosts.size).toBe(1);
		teardownExactDates();
		expect(dirtyHosts.size).toBe(0);
	});
});

// Plan 040 Step 3: the pure budget gate behind healCards' uncached-card admission, from the
// 2026-12-23 probe (252 requests / 36.59 MB per 60s aggressive home-feed scroll fresh,
// 142 / 23.48 MB warm). The span-level outcome of a skip (relative text stays) is DOM-shaped
// and stays in the NOTES list; what is pinned here is the decision that produces it.
describe("decideCardFetch session budget", () => {
	test("under budget, an uncached card is fetched", () => {
		// The cap sits between the probe's warm minute (142 fetches) and fresh minute (252).
		expect(MAX_SESSION_FETCHES).toBeGreaterThan(142);
		expect(MAX_SESSION_FETCHES).toBeLessThan(252);
		expect(decideCardFetch(null, 0)).toEqual({ kind: "fetch" });
		expect(decideCardFetch(null, MAX_SESSION_FETCHES - 1)).toEqual({ kind: "fetch" });
	});

	test("at budget, the card is skipped so its relative text is left alone", () => {
		// "skip" is what stops the scan before both the fetch and the queue entry, so nothing
		// ever touches the span: YouTube's own "2mo ago" stays on screen for the session.
		expect(decideCardFetch(null, MAX_SESSION_FETCHES)).toEqual({ kind: "skip" });
		expect(decideCardFetch(null, MAX_SESSION_FETCHES + 50)).toEqual({ kind: "skip" });
	});

	test("the budget does not gate a cached date's application", () => {
		const iso = "2026-09-25T07:35:58-07:00";
		expect(decideCardFetch(iso, MAX_SESSION_FETCHES)).toEqual({ iso, kind: "cached" });
		expect(decideCardFetch(iso, 0)).toEqual({ iso, kind: "cached" });
	});
});
