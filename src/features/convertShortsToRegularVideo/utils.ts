/**
 * Builds the regular watch URL for a Shorts URL.
 *
 * Returns `null` unless the pathname is exactly `/shorts/<id>` (optional trailing slash): other
 * `/shorts/` paths (the shelf/feed root) carry no video id to convert. Query params are preserved
 * in their original order after `v=<id>`, except `v` (replaced by the Shorts id) and `feature`
 * (a share-attribution param, e.g. `feature=share`, with no meaning on the watch page). The hash
 * is appended unchanged.
 */
import type { Nullable } from "@/src/types";
export function convertShortsUrl(url: URL): Nullable<string> {
	const match = url.pathname.match(/^\/shorts\/([^/?#]+)\/?$/);
	if (!match) return null;
	const params = new URLSearchParams();
	params.set("v", match[1]);
	for (const [key, value] of url.searchParams) {
		if (key === "v" || key === "feature") continue;
		params.append(key, value);
	}
	return `/watch?${params.toString()}${url.hash}`;
}

/**
 * Redirects the current page to the watch player when it is a Shorts URL.
 *
 * Uses `location.replace` rather than `assign` so the Shorts URL does not stay as its own history
 * entry: with `assign`, Back would return to the Shorts URL and bounce straight back into the
 * redirect, trapping the user. Returns whether a redirect was issued.
 */
export function redirectIfShorts(): boolean {
	let url: URL;
	try {
		url = new URL(window.location.href);
	} catch {
		return false;
	}
	const converted = convertShortsUrl(url);
	if (!converted) return false;
	window.location.replace(converted);
	return true;
}
