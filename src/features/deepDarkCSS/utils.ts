import { deepDarkMaterial } from "@/src/deepDarkMaterialCSS";
import { deepDarkCssID } from "@/src/utils/constants";

let adoptedTheme: CSSStyleSheet | undefined;

export function removeDeepDarkCSS() {
	document.querySelector(`#${deepDarkCssID}`)?.remove();
	removeAdoptedTheme();
}

/**
 * Material CSS is only needed when the deep-dark feature injects or updates the style tag.
 * Keep this import here so button color resolution never pulls the ~155KB string.
 */
export function updateDeepDarkCSS(presetCSS: string) {
	const css = `${deepDarkMaterial}\n${presetCSS}`;
	const existing = document.querySelector<HTMLStyleElement>(`#${deepDarkCssID}`);
	const style = document.createElement("style");
	style.id = deepDarkCssID;
	style.textContent = css;
	if (existing) existing.replaceWith(style);
	else document.head.append(style);

	// A page can block inline styles and still leave the style element in the DOM.
	if (style.sheet) {
		removeAdoptedTheme();
		return;
	}
	if (!adoptedTheme) {
		adoptedTheme = new CSSStyleSheet();
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, adoptedTheme];
	}
	adoptedTheme.replaceSync(css);
}

function removeAdoptedTheme() {
	if (!adoptedTheme) return;
	document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
		(sheet) => sheet !== adoptedTheme
	);
	adoptedTheme = undefined;
}
