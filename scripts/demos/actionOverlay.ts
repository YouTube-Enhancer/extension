import type { Page } from "@playwright/test";

import { overlayScale } from "./overlayScale";

/**
 * Keystroke/action overlays for the audience (maintainer direction):
 * demos whose trigger is invisible on camera (a key press, a modifier
 * hold, a programmatic seek) flash a streamer-style badge showing what
 * happened. Show and hide are instant calls — the caller owns the
 * visible window so the badge can coexist with the gesture it labels.
 * The badge lives inside the page, so the recorder captures it;
 * positioned top-left under the masthead so it never covers the control
 * bar or a focus ring.
 */

/** Clears the badge (call after the labeled action's beat). */
export async function hideActionOverlay(page: Page): Promise<void> {
	await setBadge(page, null);
}

/** Shows the badge; it stays up until {@link hideActionOverlay}. */
export async function showActionOverlay(page: Page, label: string): Promise<void> {
	await setBadge(page, label);
}

/** One write of the page-side badge: label to show, null to hide. */
async function setBadge(page: Page, label: null | string): Promise<void> {
	// Authored at 1280x720 like the caption; scale to the recording viewport.
	const scale = overlayScale(page);
	const px = (value: number) => `${Math.round(value * scale)}px`;
	const cssText = [
		"position:fixed",
		`left:${px(24)}`,
		`top:${px(76)}`,
		"z-index:2147483647",
		`padding:${px(8)} ${px(14)}`,
		`border-radius:${px(8)}`,
		"background:rgba(0,0,0,0.82)",
		"color:#fff",
		`font:600 ${px(18)}/1.2 Roboto, Arial, sans-serif`,
		"letter-spacing:0.04em",
		"pointer-events:none",
		"display:none"
	].join(";");
	await page.evaluate(
		({ styles, text }) => {
			let badge = document.getElementById("yte-demo-action-overlay");
			if (!badge) {
				badge = document.createElement("div");
				badge.id = "yte-demo-action-overlay";
				badge.style.cssText = styles;
				document.body.appendChild(badge);
			}
			if (text === null) {
				badge.style.display = "none";
				return;
			}
			badge.textContent = text;
			badge.style.display = "block";
		},
		{ styles: cssText, text: label }
	);
}
