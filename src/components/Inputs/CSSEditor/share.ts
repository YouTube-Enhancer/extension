const CSS_SHARE_URL = "https://yt-enhancer.dev/css-snippets/share";

/**
 * The CSS rides in the URL fragment, so it never reaches a server log or the website request
 * path; the share page decodes it locally. The encoding is base64url over the UTF-8 bytes.
 */
export function buildCssShareUrl(code: string): string {
	return `${CSS_SHARE_URL}#css=${encodeCssForShare(code)}`;
}

export function canShareCustomCss(code: string, disabled: boolean): boolean {
	return !disabled && code.trim().length > 0;
}

export function encodeCssForShare(code: string): string {
	const bytes = new TextEncoder().encode(code);
	let binary = "";
	const chunkSize = 0x8000;
	for (let offset = 0; offset < bytes.length; offset += chunkSize) {
		binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
	}
	return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
