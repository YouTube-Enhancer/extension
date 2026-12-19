import { describe, expect, test } from "vitest";

import { boundedCacheWrite, isUploadDate, MAX_CACHED_DATES } from "./cache";

const iso = (n: number) => `2026-01-${String((n % 28) + 1).padStart(2, "0")}T00:00:00+00:00`;

describe("boundedCacheWrite", () => {
	test("inserts below the cap without evicting anything", () => {
		let map: Record<string, string> = {};
		for (let i = 0; i < 10; i++) map = boundedCacheWrite(map, `vid${i}`, iso(i));
		expect(Object.keys(map)).toHaveLength(10);
		expect(map.vid0).toBe(iso(0));
	});

	test("holds the bound and evicts the oldest entries first under pressure", () => {
		let map: Record<string, string> = {};
		const total = MAX_CACHED_DATES + 25;
		for (let i = 0; i < total; i++) map = boundedCacheWrite(map, `vid${i}`, iso(i));
		const keys = Object.keys(map);
		expect(keys).toHaveLength(MAX_CACHED_DATES);
		// The first 25 (oldest) are gone; everything from the 26th on survives.
		expect(map.vid0).toBeUndefined();
		expect(map.vid24).toBeUndefined();
		expect(map.vid25).toBeDefined();
		expect(map[`vid${total - 1}`]).toBeDefined();
	});

	test("refreshing an existing id does not grow the map or move its slot", () => {
		let map: Record<string, string> = { vidA: iso(1), vidB: iso(2) };
		map = boundedCacheWrite(map, "vidA", iso(99));
		expect(Object.keys(map)).toEqual(["vidA", "vidB"]);
		expect(map.vidA).toBe(iso(99));
	});
});

describe("isUploadDate", () => {
	test("accepts ISO 8601 upload dates", () => {
		expect(isUploadDate("2026-09-25T07:35:58-07:00")).toBe(true);
		expect(isUploadDate("2026-09-25")).toBe(true);
	});

	test("rejects null and anything that is not date-shaped", () => {
		expect(isUploadDate(null)).toBe(false);
		expect(isUploadDate("")).toBe(false);
		expect(isUploadDate("not a date")).toBe(false);
		expect(isUploadDate("14 years ago")).toBe(false);
	});
});
