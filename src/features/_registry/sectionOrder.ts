/**
 * The order sections render in on the options page and in the README feature list. Both readers share this list so
 * the page and the README cannot drift apart. `customCSS` always sorts last; an ID not listed here (a future
 * section) sorts after every listed one, still before `customCSS`.
 */
export const SECTION_ORDER = [
	"playback",
	"audio",
	"buttons",
	"automation",
	"hide",
	"appearance",
	"deepDarkCSS",
	"customFontFamily",
	"miniPlayer",
	"playlistLength",
	"keywordBlocklist",
	"videoHistory",
	"miscellaneous",
	"customCSS"
] as const;

const CUSTOM_CSS = "customCSS";

/**
 * Comparator putting section IDs in `SECTION_ORDER`. Unknown IDs sort after every listed one; `customCSS` is always
 * last regardless of position in the list.
 */
export function compareSections(a: string, b: string): number {
	// Sort comparators must be reflexive: without this, ("customCSS", "customCSS") returns 1.
	if (a === b) return 0;
	if (a === CUSTOM_CSS) return 1;
	if (b === CUSTOM_CSS) return -1;
	const indexA = (SECTION_ORDER as readonly string[]).indexOf(a);
	const indexB = (SECTION_ORDER as readonly string[]).indexOf(b);
	// SECTION_ORDER.length beats every real index, so unlisted sections land after the listed ones.
	return (
		(indexA === -1 ? SECTION_ORDER.length : indexA) -
		(indexB === -1 ? SECTION_ORDER.length : indexB)
	);
}
