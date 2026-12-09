/**
 * Languages YouTube offers as audio tracks, as the language part of a track id ("es-419" in
 * "es-419.3"). A bare code such as "es" also matches its regional tracks ("es-ES", "es-419").
 */
export const audioTrackLanguages = [
	"ar",
	"bn",
	"de",
	"en",
	"en-GB",
	"en-US",
	"es",
	"es-419",
	"es-ES",
	"fr",
	"he",
	"hi",
	"id",
	"it",
	"ja",
	"ko",
	"ml",
	"mr",
	"nl",
	"pa",
	"pl",
	"pt",
	"pt-BR",
	"pt-PT",
	"ru",
	"ta",
	"te",
	"th",
	"tr",
	"uk",
	"vi",
	"zh-Hans",
	"zh-Hant"
] as const;

const labelCache = new Map<string, string>();

/**
 * The language's own name for itself followed by its code, e.g. "español (Latinoamérica) (es-419)".
 * Cached, since the settings page asks for every label on each render.
 */
export function getLanguageLabel(code: string): string {
	const cached = labelCache.get(code);
	if (cached !== undefined) return cached;
	let label = code;
	try {
		const name = new Intl.DisplayNames([code], { type: "language" }).of(code);
		if (name && name !== code) label = `${name} (${code})`;
	} catch {
		// An unsupported code keeps the bare code as its label.
	}
	labelCache.set(code, label);
	return label;
}
