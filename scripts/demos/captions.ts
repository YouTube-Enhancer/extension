import type { Page } from "@playwright/test";

import { overlayScale } from "./overlayScale";

/**
 * Subtitle-style narration for the audience (maintainer direction,
 * 2026-12-13): when a demo's story needs words (what is configured, what
 * to watch for, why nothing happens), the scenario shows a top-center
 * caption that the recorder burns into the clip. Separate from the
 * top-left action badge (`actionOverlay.ts`), which labels gestures
 * (keystrokes, wheel direction); captions narrate phases and can coexist
 * with a badge on the same top row (badge left, caption centre).
 *
 * House rules for scenario authors:
 * - One caption per phase: present tense, roughly 60 characters max,
 *   narrating the configuration or the thing to watch ("Plain scroll:
 *   volume stays put").
 * - Show before the phase's beat, hide when it ends. Prefer windows the
 *   scenario already spends waiting (enable waits, gate polls, trailing
 *   beats) so captions do not inflate the 4-30 s clip budget; an extra
 *   dwell of up to ~1 s is acceptable only when no window exists.
 * - Every visible change should have a caption or an action badge up
 *   when it happens.
 * - The caption sits top-center, clear of the player controls and of the
 *   top-left action badge: it never covers the control it is about, in
 *   either windowed or fullscreen recordings, or on the website's own
 *   players (whose controls all live at the bottom). Both are fixed page
 *   elements inside the recorder's viewport.
 */

/** Show, dwell, hide: the common "explain for N ms" beat in one call. */
export async function captionFor(page: Page, text: string, ms: number): Promise<void> {
	await showCaption(page, text);
	await page.waitForTimeout(ms);
	await hideCaption(page);
}

/** Clears the caption (call after the narration beat). */
export async function hideCaption(page: Page): Promise<void> {
	await setCaption(page, null);
}

/** Shows the caption; it stays up until {@link hideCaption}. */
export async function showCaption(page: Page, text: string): Promise<void> {
	await setCaption(page, text);
}

/** One write of the page-side caption: text to show, null to hide. */
async function setCaption(page: Page, text: null | string): Promise<void> {
	// The design is authored at 1280x720; scale it to the recording viewport
	// so the narration keeps its size relative to the frame at any record size.
	const scale = overlayScale(page);
	const px = (value: number) => `${Math.round(value * scale)}px`;
	const cssText = [
		"position:fixed",
		"left:50%",
		`top:${px(76)}`,
		"transform:translateX(-50%)",
		"z-index:2147483647",
		`max-width:${px(760)}`,
		`padding:${px(7)} ${px(16)}`,
		`border-radius:${px(8)}`,
		"background:rgba(0,0,0,0.82)",
		"color:#fff",
		`font:600 ${px(17)}/1.4 Roboto, Arial, sans-serif`,
		"text-align:center",
		"letter-spacing:0.02em",
		"pointer-events:none",
		"display:none"
	].join(";");
	await page.evaluate(
		({ styles, value }) => {
			let caption = document.getElementById("yte-demo-caption");
			if (!caption) {
				caption = document.createElement("div");
				caption.id = "yte-demo-caption";
				caption.style.cssText = styles;
				document.body.appendChild(caption);
			}
			if (value === null) {
				caption.style.display = "none";
				return;
			}
			caption.textContent = value;
			caption.style.display = "block";
		},
		{ styles: cssText, value: text }
	);
}
