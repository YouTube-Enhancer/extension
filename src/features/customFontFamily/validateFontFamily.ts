/**
 * Apply-time validation for the `customFontFamily` config value.
 *
 * `applyFont` interpolates the value straight into a stylesheet body, so a `;` or `}` in it would
 * escape the declaration and become arbitrary CSS in youtube.com's page scope. The metadata field
 * stays a plain `z.string()` (settings input, config imports and managed policy all feed it), so
 * the value is checked here — pure, no DOM — before anything is interpolated.
 */
import type { Nullable } from "@/src/types";
/** One CSS ident: `[a-zA-Z_-]` first, then letters, digits, `_` and `-`. */
const CSS_IDENT = /^[a-zA-Z_-][a-zA-Z0-9_-]*$/;
/**
 * Characters that must not appear inside a quoted family name: the backslash (CSS escape — the
 * whole point of quoting is that the content cannot escape) and the braces/semicolon that would
 * end the declaration if they ever reached the stylesheet unquoted.
 */
const FORBIDDEN_IN_QUOTES = /[\\;{}]/;

/**
 * Splits a family list on its top-level commas; a comma inside a quoted name does not separate
 * entries, so `"Font, Bold", Arial` stays two entries.
 */
const splitFamilyList = (value: string): string[] => {
	const parts: string[] = [];
	let current = "";
	let quote: Nullable<string> = null;
	for (const char of value) {
		if (quote) {
			if (char === quote) quote = null;
			current += char;
			continue;
		}
		if (char === '"' || char === "'") {
			quote = char;
			current += char;
			continue;
		}
		if (char === ",") {
			parts.push(current);
			current = "";
			continue;
		}
		current += char;
	}
	parts.push(current);
	return parts;
};

/**
 * True when `value` is a well-formed CSS font-family list: every entry is either a quoted string
 * (delimited by the same quote, with no backslash, brace, semicolon or unescaped quote inside) or
 * one or more space-separated CSS idents — an unquoted sequence such as `Times New Roman` is a
 * legal CSS family name. Everything else — statement separators, rule closers, parentheses, stray
 * quotes, empty entries — is rejected, so nothing but family names can reach the stylesheet.
 */
export function isValidFontFamilyList(value: string): boolean {
	if (typeof value !== "string") return false;
	return splitFamilyList(value).every((entry) => {
		const part = entry.trim();
		if (part.length === 0) return false;
		const quote = part.startsWith('"') ? '"' : part.startsWith("'") ? "'" : null;
		if (quote) {
			// A quoted entry must open and close with the same quote and hold nothing that
			// could escape it.
			if (part.length < 2 || !part.endsWith(quote)) return false;
			const interior = part.slice(1, -1);
			if (interior.length === 0) return false;
			if (interior.includes(quote) || FORBIDDEN_IN_QUOTES.test(interior)) return false;
			return true;
		}
		// An unquoted entry is a sequence of one or more idents separated by whitespace runs. CSS
		// collapses any run of whitespace to a single separator, so `Times  New Roman` (double space)
		// and tab-separated idents are legal; splitting on `/\s+/` mirrors that. `part` is already
		// trimmed above and cannot be empty here, so the split never yields an empty head or tail
		// part — and CSS_IDENT would reject `""` anyway.
		return part.split(/\s+/).every((ident) => CSS_IDENT.test(ident));
	});
}
