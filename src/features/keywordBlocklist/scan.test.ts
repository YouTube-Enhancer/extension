import { describe, expect, test } from "vitest";

import { getTextTargets } from "./index";

/**
 * Stand-in for an element in a text-target chain: a parent link plus `closest`'s nearest-match-or-self
 * walk. The feature only ever calls those two members on a candidate, so a real DOM is not needed to
 * exercise the filter (the unit suite runs in Node).
 */
type FakeTarget = {
	closest: (selector: string) => FakeTarget | null;
	parentElement: FakeTarget | null;
};

/** A container whose `querySelectorAll` hands back exactly the given candidates. */
function fakeContainer(targets: FakeTarget[]): HTMLElement {
	return { querySelectorAll: () => targets } as unknown as HTMLElement;
}

/** Builds one chain element; `isTarget` marks it as matching the feature's text target selector. */
function fakeElement(parentElement: FakeTarget | null, isTarget: boolean): FakeTarget {
	const element: FakeTarget = {
		closest: (selector) => (isTarget ? element : (parentElement?.closest(selector) ?? null)),
		parentElement
	};
	return element;
}

describe("getTextTargets", () => {
	test("keeps a target whose ancestors are not text targets", () => {
		const card = fakeElement(null, false);
		const title = fakeElement(card, true);
		expect(getTextTargets(fakeContainer([title]))).toEqual([title]);
	});
	test("keeps only one element of a nested chain", () => {
		const card = fakeElement(null, false);
		const outer = fakeElement(card, true);
		const inner = fakeElement(outer, true);
		expect(getTextTargets(fakeContainer([outer, inner]))).toEqual([outer]);
	});
	test("keeps a target under several non-matching ancestors", () => {
		const page = fakeElement(null, false);
		const card = fakeElement(page, false);
		const title = fakeElement(card, true);
		expect(getTextTargets(fakeContainer([title]))).toEqual([title]);
	});
	test("keeps sibling targets that do not contain each other", () => {
		const card = fakeElement(null, false);
		const first = fakeElement(card, true);
		const second = fakeElement(card, true);
		expect(getTextTargets(fakeContainer([first, second]))).toEqual([first, second]);
	});
});
