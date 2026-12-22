import { describe, expect, test } from "vitest";

import { compareSections, SECTION_ORDER } from "./sectionOrder";

const CUSTOM_CSS = "customCSS";
// A listed section id (the first of the order), the always-last one, and one the list does not know.
const [LISTED] = SECTION_ORDER;
const UNKNOWN = "zzUnlistedSection";

describe("compareSections", () => {
	test("returns 0 when an id is compared to itself", () => {
		expect(compareSections(LISTED, LISTED)).toBe(0);
		expect(compareSections(CUSTOM_CSS, CUSTOM_CSS)).toBe(0);
		expect(compareSections(UNKNOWN, UNKNOWN)).toBe(0);
	});

	test("is antisymmetric: swapping the arguments flips the sign", () => {
		const pairs: [string, string][] = [
			["audio", "miscellaneous"],
			[LISTED, UNKNOWN],
			[UNKNOWN, CUSTOM_CSS],
			[LISTED, CUSTOM_CSS],
			[UNKNOWN, "zzAnotherUnlistedSection"]
		];
		for (const [a, b] of pairs) {
			// Written as the comparator contract states it: strict equality, so equal ids (sign 0)
			// against themselves pass too.
			expect(Math.sign(compareSections(a, b)) === -Math.sign(compareSections(b, a))).toBe(true);
		}
	});

	test("sorts customCSS last against a listed and an unknown id, both directions", () => {
		expect(compareSections(CUSTOM_CSS, LISTED)).toBeGreaterThan(0);
		expect(compareSections(LISTED, CUSTOM_CSS)).toBeLessThan(0);
		expect(compareSections(CUSTOM_CSS, UNKNOWN)).toBeGreaterThan(0);
		expect(compareSections(UNKNOWN, CUSTOM_CSS)).toBeLessThan(0);
	});

	test("sorts unknown ids after listed ones", () => {
		for (const id of SECTION_ORDER) {
			// customCSS is not "a listed one" here: compareSections gives it its own always-last
			// rule, and unknown ids sort before it.
			if (id === CUSTOM_CSS) continue;
			expect(compareSections(UNKNOWN, id)).toBeGreaterThan(0);
			expect(compareSections(id, UNKNOWN)).toBeLessThan(0);
		}
	});
});
