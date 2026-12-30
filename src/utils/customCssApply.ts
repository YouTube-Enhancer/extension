import type { Nullable } from "@/src/types";
export const APPLY_CUSTOM_CSS_MESSAGE_TYPE = "yt-enhancer:apply-custom-css";
export const MAX_CUSTOM_CSS_APPLY_CODE_LENGTH = 100000;
export const PENDING_CUSTOM_CSS_APPLY_KEY = "pendingCustomCssApply";
export const PENDING_CUSTOM_CSS_MAX_AGE_MS = 10 * 60 * 1000;
/**
 * Content-script bridge used where web pages cannot message the extension directly (Firefox exposes
 * no page-side `runtime.sendMessage`, and an unpacked Chromium build has a different ID than the
 * store ID the website tries). The website button dispatches the request event on its own pages;
 * the `websiteBridge` content script (injected only on those pages) forwards the code to the
 * background with the message type below and echoes the outcome back with the result event. The
 * event names are the shared contract with the website button, like the message type above.
 */
export const WEBSITE_BRIDGE_APPLY_MESSAGE_TYPE = "yt-enhancer:website-bridge-apply-css";
export const WEBSITE_BRIDGE_REQUEST_EVENT = "yte:apply-custom-css-request";
export const WEBSITE_BRIDGE_RESULT_EVENT = "yte:apply-custom-css-result";

export type PendingCustomCssApply = {
	code: string;
	ts: number;
};

/**
 * Validates a message arriving through `onMessageExternal`. Only the exact type, version 1, and a
 * non-empty code within the length cap pass; no other fields are read.
 */
export function parseApplyCustomCssMessage(message: unknown): Nullable<string> {
	if (typeof message !== "object" || message === null) return null;
	const { code, type, version } = message as Record<string, unknown>;
	if (type !== APPLY_CUSTOM_CSS_MESSAGE_TYPE || version !== 1) return null;
	return parseCustomCssCode(code);
}

/** Validates a bare code value (the website-bridge message carries no type/version of its own). */
export function parseCustomCssCode(value: unknown): Nullable<string> {
	if (
		typeof value !== "string" ||
		value.length === 0 ||
		value.length > MAX_CUSTOM_CSS_APPLY_CODE_LENGTH
	)
		return null;
	return value;
}

/**
 * Validates a stored pending value read back by the options page. A value that is malformed, or
 * older than the freshness window, yields `null` so the caller can clear it without showing a
 * banner.
 */
export function parsePendingCustomCssApply(
	value: unknown,
	now: number
): Nullable<PendingCustomCssApply> {
	if (typeof value !== "object" || value === null) return null;
	const { code, ts } = value as Record<string, unknown>;
	if (
		typeof code !== "string" ||
		code.length === 0 ||
		code.length > MAX_CUSTOM_CSS_APPLY_CODE_LENGTH
	)
		return null;
	if (typeof ts !== "number" || !Number.isFinite(ts)) return null;
	const age = now - ts;
	if (age < 0 || age >= PENDING_CUSTOM_CSS_MAX_AGE_MS) return null;
	return { code, ts };
}
