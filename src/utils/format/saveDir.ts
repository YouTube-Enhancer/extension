import type { Nullable } from "@/src/types";

/** Whether `value` is a usable screenshot subfolder (see {@link normalizeScreenshotSaveDir}). */
export function isValidScreenshotSaveDir(value: string): boolean {
	return normalizeScreenshotSaveDir(value) !== null;
}

/**
 * Normalizes a screenshot subfolder relative to the browser Downloads folder.
 *
 * Extensions cannot write outside Downloads, and `chrome.downloads` rejects
 * absolute paths and `..` segments, so only a relative folder path is usable:
 * forward slashes separate folders, no leading separator, no backslashes, and
 * no empty, `.` or `..` segments. Surrounding whitespace on the whole value and
 * on each segment is trimmed, so `" Pictures / Screenshots "` becomes
 * `"Pictures/Screenshots"`. An empty (or all-whitespace) value is valid and
 * means the Downloads root itself.
 *
 * @returns The normalized relative path, `""` for the Downloads root, or null
 * when the value is not a usable relative subfolder.
 */
export function normalizeScreenshotSaveDir(value: string): Nullable<string> {
	const trimmed = value.trim();
	if (!trimmed) return "";
	if (trimmed.startsWith("/") || trimmed.includes("\\")) return null;
	// Control characters can never appear in a folder name the downloads API accepts.
	/* oxlint-disable no-control-regex -- rejecting C0 control chars in a path on purpose */
	if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
	/* oxlint-enable no-control-regex */
	const segments = trimmed.split("/").map((segment) => segment.trim());
	if (segments.some((segment) => segment === "" || segment === "." || segment === ".."))
		return null;
	return segments.join("/");
}
