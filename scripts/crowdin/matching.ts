/**
 * Reverse matching for Crowdin context screenshots: turn the rendered English UI back into
 * locale keys so each visible string can be tagged with its position on a screenshot.
 *
 * The in-page half (`scanRootInPage`) runs through Playwright's `locator.evaluate`, which
 * serializes the function source into the page - it must stay fully self-contained (no
 * imports, no closures over module state).
 */

export type MatchIndex = {
	/** Placeholder-free values long enough to be phrases, for embedded matching. */
	embedded: string[];
	exact: Map<string, string[]>;
	patterns: { keys: string[]; regex: RegExp }[];
	/** Short values, matched word-boundary-only inside texts an interpolated template already
	 * claimed - so " or " lands in its own sentence instead of every word on the page. */
	short: { regex: RegExp; value: string }[];
	/** Every key's raw value, so a match can be checked against the other matched values. */
	values: Map<string, string>;
};

export type Rect = { height: number; width: number; x: number; y: number };

export type ScannedItem = { kind: "attr" | "text"; rect: Rect; value: string };

export type ScanResult = {
	dpr: number;
	items: ScannedItem[];
	root: Rect;
	viewport: { height: number; width: number };
};

/**
 * Builds the lookup used per scanned text: exact normalized-value matches first, then
 * i18next-interpolated values (`{{VAR}}`) as anchored regexes so a rendered
 * "Disabled when 'Loop button' is enabled" still finds its template key.
 */
export function buildMatchIndex(locale: Map<string, string>): MatchIndex {
	const exact = new Map<string, string[]>();
	const patterns: MatchIndex["patterns"] = [];
	const embedded: string[] = [];
	const short: MatchIndex["short"] = [];
	for (const [key, value] of locale) {
		const normalized = normalizeText(value);
		if (!normalized) continue;
		if (normalized.includes("{{")) {
			// A placeholder inside quotes ('{{OPTION}}') renders as one quoted token: the
			// product interpolates plain labels, so `[^']+` keeps a multi-option list
			// ("'A' or 'B'") from matching a singular template. Bare placeholders keep the
			// permissive `.+?` - their params legitimately carry the quote characters
			// ({{OPTIONS}} is pre-joined as "'A' or 'B'").
			const parts = normalized.split(/\{\{[^}]+\}\}/);
			let source = escapeRegExp(parts[0]);
			for (let i = 1; i < parts.length; i++) {
				const quoted = parts[i - 1].endsWith("'") && parts[i].startsWith("'");
				source += quoted ? "[^']+" : ".+?";
				source += escapeRegExp(parts[i]);
			}
			patterns.push({ keys: [key], regex: new RegExp(`^${source}$`) });
		} else {
			const keys = exact.get(normalized) ?? [];
			keys.push(key);
			exact.set(normalized, keys);
			// A multi-line value often renders as one text node per line (toasts split on the
			// newline), so each line is an alias for the same key - otherwise the first line
			// alone never equals the whole value.
			for (const rawLine of value.split(/\r?\n/)) {
				const line = normalizeText(rawLine);
				if (line.length < 2 || line === normalized) continue;
				const lineKeys = exact.get(line) ?? [];
				lineKeys.push(key);
				exact.set(line, lineKeys);
			}
			if (normalized.length >= 12) {
				// Phrases (placement fragments like "below the player controls") only ever appear
				// embedded inside a larger interpolated title, so they need a substring route too.
				embedded.push(normalized);
			} else if (normalized.length >= 2) {
				// Short values (" or ", "Ctrl") are substring noise on their own; they are matched
				// only inside pattern-claimed texts (see matchText), where a word boundary is safe.
				short.push({
					regex: new RegExp(`(?<!\\w)${escapeRegExp(normalized)}(?!\\w)`),
					value: normalized
				});
			}
		}
	}
	return { embedded, exact, patterns, short, values: new Map(locale) };
}

/** Dotted key paths for every string in the locale file - the identifier Crowdin gives JSON strings. */
export function flattenLocale(
	node: unknown,
	prefix = "",
	out: Map<string, string> = new Map()
): Map<string, string> {
	if (typeof node === "string") {
		if (prefix) out.set(prefix, node);
		return out;
	}
	if (node && typeof node === "object" && !Array.isArray(node)) {
		for (const [key, value] of Object.entries(node)) {
			flattenLocale(value, prefix ? `${prefix}.${key}` : key, out);
		}
	}
	return out;
}

export function matchText(index: MatchIndex, raw: string): string[] {
	const normalized = normalizeText(raw);
	if (!normalized) return [];
	// All three routes run: one text can carry an exact value, an interpolated template, and
	// an embedded phrase at once - "Place the loop button below the player controls" is a
	// pattern hit for the title and a substring hit for the placement fragment inside it.
	const keys = new Set<string>();
	const exact = index.exact.get(normalized);
	if (exact) for (const key of exact) keys.add(key);
	let patternHit = false;
	for (const { keys: patternKeys, regex } of index.patterns) {
		if (regex.test(normalized)) {
			patternHit = true;
			for (const key of patternKeys) keys.add(key);
		}
	}
	// Short values only get word-boundary matching inside a template's own sentence: that is
	// where their interpolation params ("Ctrl" in "{{KEY}} key", " or " in the either-label)
	// actually appear, without "or" tagging every paragraph on the page.
	if (patternHit) {
		for (const { regex, value } of index.short) {
			if (!regex.test(normalized)) continue;
			for (const key of index.exact.get(value) ?? []) keys.add(key);
		}
	}
	for (const phrase of index.embedded) {
		if (normalized.includes(phrase)) {
			for (const key of index.exact.get(phrase) ?? []) keys.add(key);
		}
	}
	// When the text itself is a locale value verbatim, a matched value sitting strictly
	// inside it is a partial match of the same reading - "Hide end screen cards" within
	// "Hide end screen cards button" - and would highlight a string the words do not say.
	// Those keys keep the tag on their own text elsewhere; this item carries the real one.
	if (exact) {
		for (const key of [...keys]) {
			const value = normalizeText(index.values.get(key) ?? "");
			if (value && value.length < normalized.length && normalized.includes(value)) {
				keys.delete(key);
			}
		}
	}
	return [...keys];
}

/** Collapses the whitespace differences between a locale value and how the DOM renders it. */
export function normalizeText(value: string): string {
	return value.replace(/\s+/g, " ").trim();
}

/**
 * Runs in the page: every visible text node plus the attributes that carry translated copy
 * without a text node (`title`, `data-yte-tooltip`, `aria-label`, `placeholder`,
 * `data-title`), each with its viewport-relative rect, alongside the root's own rect and
 * the device pixel ratio. Walks
 * open shadow trees too - YouTube's button components keep their accessibility labels
 * inside shadow roots, which a plain querySelectorAll never crosses.
 */
export function scanRootInPage(el: Element): ScanResult {
	const dpr = window.devicePixelRatio || 1;
	const toRect = (left: number, top: number, width: number, height: number): Rect => ({
		height,
		width,
		x: left,
		y: top
	});
	const rootBox = el.getBoundingClientRect();
	const root = toRect(rootBox.x, rootBox.y, rootBox.width, rootBox.height);
	const items: ScannedItem[] = [];
	const push = (value: null | string, rect: Rect, kind: ScannedItem["kind"]) => {
		if (!value || !value.trim()) return;
		if (rect.width <= 0 || rect.height <= 0) return;
		items.push({ kind, rect, value });
	};
	const roots: (Element | ShadowRoot)[] = [el];
	const seen = new Set<Element | ShadowRoot>([el]);
	const grow = (node: Element | ShadowRoot) => {
		for (const child of node.querySelectorAll("*")) {
			if (seen.has(child)) continue;
			seen.add(child);
			roots.push(child);
			if (child.shadowRoot && !seen.has(child.shadowRoot)) {
				seen.add(child.shadowRoot);
				roots.push(child.shadowRoot);
				grow(child.shadowRoot);
			}
		}
	};
	grow(el);
	// Text nodes: the union of their line boxes, so a wrapped label stays one tag.
	for (const treeRoot of roots) {
		const range = document.createRange();
		const walker = document.createTreeWalker(treeRoot, NodeFilter.SHOW_TEXT);
		let node = walker.nextNode();
		while (node) {
			const { parentElement } = node;
			if (parentElement && !parentElement.closest("script, style, noscript")) {
				range.selectNode(node);
				let left = Infinity;
				let top = Infinity;
				let right = -Infinity;
				let bottom = -Infinity;
				for (const line of range.getClientRects()) {
					if (line.width <= 0 || line.height <= 0) continue;
					left = Math.min(left, line.left);
					top = Math.min(top, line.top);
					right = Math.max(right, line.right);
					bottom = Math.max(bottom, line.bottom);
				}
				if (left <= right && top <= bottom) {
					push(node.textContent, toRect(left, top, right - left, bottom - top), "text");
				}
			}
			node = walker.nextNode();
		}
	}
	// Attributes: the element's own rect is the best available position for copy that only
	// exists as a tooltip, accessible name, image alt, or button caption. The root joins its
	// descendants - a leaf element (an input button, a tooltip) has no descendants at all,
	// and skipping it meant those captures scanned nothing.
	for (const treeRoot of roots) {
		const candidates: Element[] =
			treeRoot instanceof Element
				? [treeRoot, ...treeRoot.querySelectorAll("*")]
				: [...treeRoot.querySelectorAll("*")];
		for (const candidate of candidates) {
			const box = candidate.getBoundingClientRect();
			const rect = toRect(box.x, box.y, box.width, box.height);
			push(candidate.getAttribute("title"), rect, "attr");
			push(candidate.getAttribute("data-yte-tooltip"), rect, "attr");
			push(candidate.getAttribute("aria-label"), rect, "attr");
			push(candidate.getAttribute("placeholder"), rect, "attr");
			push(candidate.getAttribute("data-title"), rect, "attr");
			push(candidate.getAttribute("alt"), rect, "attr");
			// A button input's value IS its visible caption; a text field's value is user data.
			const { tagName } = candidate;
			const type = candidate.getAttribute("type");
			if (tagName === "INPUT" && (type === "button" || type === "submit" || type === "reset")) {
				push(candidate.getAttribute("value"), rect, "attr");
			}
		}
	}
	return {
		dpr,
		items,
		root,
		viewport: { height: window.innerHeight, width: window.innerWidth }
	};
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
