import type { Page } from "@playwright/test";

/**
 * Styling scale for the burned-in overlays (captions, action badges): their
 * fixed px values (fonts, paddings, offsets, widths) were authored against a
 * 1280x720 recording, so each one multiplies by the viewport width over 1280.
 * Clamped to [1, 2]: never smaller than the authored design, and no runaway
 * growth on ultrawide recordings. Viewport-relative because the recorder runs
 * at 1920x1080 by default (`DEFAULT_RECORD_SIZE` in runScenario.ts) - a
 * hardcoded 720p layout would render proportionally tiny at the larger size.
 */
export function overlayScale(page: Page): number {
	const width = page.viewportSize()?.width ?? 1280;
	return Math.min(2, Math.max(1, width / 1280));
}
