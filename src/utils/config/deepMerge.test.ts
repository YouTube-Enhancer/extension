import { describe, expect, test } from "vitest";

import { deepMerge } from "@/src/utils/config/utils";

describe("deepMerge", () => {
	test("overwrites top-level keys with the source value and keeps the rest", () => {
		expect(deepMerge({ a: 1, b: 2 }, { b: 3, c: 4 })).toEqual({ a: 1, b: 3, c: 4 });
	});

	test("merges nested objects key by key", () => {
		expect(
			deepMerge({ nested: { keep: 1, overwrite: 2 } }, { nested: { add: 3, overwrite: 9 } })
		).toEqual({ nested: { add: 3, keep: 1, overwrite: 9 } });
	});

	test("a source array replaces a target object wholesale (no merge)", () => {
		expect(deepMerge({ list: { a: 1 } }, { list: [1, 2] })).toEqual({ list: [1, 2] });
	});

	test("a source object replaces a target array wholesale", () => {
		expect(deepMerge({ list: [1, 2] }, { list: { a: 1 } })).toEqual({ list: { a: 1 } });
	});

	test("a source array replaces a target array wholesale", () => {
		expect(deepMerge({ list: [1, 2] }, { list: [3] })).toEqual({ list: [3] });
	});

	test("keeps target keys the source never mentions, including null values", () => {
		expect(deepMerge({ drop: 1, keep: null }, { drop: 2 })).toEqual({ drop: 2, keep: null });
	});

	test("a source key holding undefined overwrites the target value in place", () => {
		const result = deepMerge({ key: 1 }, { key: undefined });
		expect(Object.keys(result)).toEqual(["key"]);
		expect(result.key).toBeUndefined();
	});

	// This input class is exactly where merges get dangerous.
	test("constructor is copied as an own data property (no prototype write)", () => {
		const source = JSON.parse('{"constructor": {"prototype": {"polluted": true}}}') as Record<
			string,
			unknown
		>;
		const result = deepMerge({ plain: 1 }, source);

		expect(result.constructor).toEqual({ prototype: { polluted: true } });
		expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
		// The real prototype object is untouched.
		expect(Object.prototype.constructor).toBe(Object);
		expect((Object.prototype as unknown as Record<string, unknown>).polluted).toBeUndefined();
	});

	// SUSPECT: `merged["__proto__"] = value` hits Object.prototype's __proto__ SETTER instead of
	// defining an own key, so the merge result silently changes [[Prototype]] to attacker-supplied
	// data (`result.injected === true` with no own key). Global Object.prototype is not polluted
	// here, but every key of the injected object becomes readable on the merged config.
	test("__proto__ is applied through the prototype setter, not as an own key", () => {
		const source = JSON.parse('{"__proto__": {"injected": true}}') as Record<string, unknown>;
		const result = deepMerge({ plain: 1 }, source);

		expect(result.plain).toBe(1);
		expect(Object.keys(result)).toEqual(["plain"]);
		expect(result.injected).toBe(true);
		expect(Object.getPrototypeOf(result)).toEqual({ injected: true });
		// No global pollution: a fresh object must not see the injected key.
		expect(({} as Record<string, unknown>).injected).toBeUndefined();
		expect(Object.getPrototypeOf({})).toBe(Object.prototype);
	});
});
