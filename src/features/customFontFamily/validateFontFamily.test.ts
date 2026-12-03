import { describe, expect, test } from "vitest";

import { isValidFontFamilyList } from "@/src/features/customFontFamily/validateFontFamily";

describe("isValidFontFamilyList", () => {
	test("accepts the documented and everyday family lists", () => {
		expect(isValidFontFamilyList("Arial, sans-serif")).toBe(true);
		expect(isValidFontFamilyList('"Helvetica Neue", Arial')).toBe(true);
		expect(isValidFontFamilyList("'My Font'")).toBe(true);
		expect(isValidFontFamilyList("system-ui")).toBe(true);
	});

	test("keeps a comma inside a quoted name from splitting the entry", () => {
		expect(isValidFontFamilyList('"Font, Bold", Arial')).toBe(true);
	});

	test("accepts an apostrophe inside a double-quoted name", () => {
		expect(isValidFontFamilyList('"Franklin Gothic Heavy It\'s Fine"')).toBe(true);
	});

	test("rejects a value that escapes the declaration", () => {
		expect(isValidFontFamilyList("Arial; } body { display:none")).toBe(false);
	});

	test("rejects a quoted entry holding a rule closer", () => {
		expect(isValidFontFamilyList('"}"')).toBe(false);
	});

	test("accepts an unquoted multi-word family name — a legal CSS ident sequence", () => {
		expect(isValidFontFamilyList("foo bar,baz")).toBe(true);
		expect(isValidFontFamilyList("Times New Roman")).toBe(true);
		expect(isValidFontFamilyList("Franklin Gothic Heavy")).toBe(true);
	});

	test("treats a whitespace run as one separator, like CSS does", () => {
		// CSS collapses whitespace runs, so a double space (or a tab) between idents is legal.
		expect(isValidFontFamilyList("Times  New Roman")).toBe(true);
		expect(isValidFontFamilyList("Times	New Roman")).toBe(true);
		// The entry is trimmed before it is split, so the trailing run here collapses away rather
		// than producing an empty part — this stays `true` under the current rules (an entry is
		// only empty when the whole entry trims to nothing, as below).
		expect(isValidFontFamilyList("Arial  , sans-serif")).toBe(true);
	});

	test("rejects empty entries", () => {
		expect(isValidFontFamilyList("")).toBe(false);
		expect(isValidFontFamilyList("Arial,,sans-serif")).toBe(false);
		expect(isValidFontFamilyList("Arial, sans-serif,")).toBe(false);
		expect(isValidFontFamilyList("   ")).toBe(false);
	});

	test("rejects backslash escapes", () => {
		expect(isValidFontFamilyList('"My \\ Font"')).toBe(false);
		expect(isValidFontFamilyList("Arial\\,sans-serif")).toBe(false);
	});

	test("rejects function-call syntax", () => {
		expect(isValidFontFamilyList("expression(alert(1))")).toBe(false);
	});

	test("rejects unterminated or mismatched quotes", () => {
		expect(isValidFontFamilyList('"Arial')).toBe(false);
		expect(isValidFontFamilyList("\"Arial'")).toBe(false);
		expect(isValidFontFamilyList('"Arial" sans')).toBe(false);
		expect(isValidFontFamilyList('""')).toBe(false);
	});
});
