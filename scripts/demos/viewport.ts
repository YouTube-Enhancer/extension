import type { Page } from "@playwright/test";

/** Neutral hover point: the viewport centre, at whatever size this clip records. */
export async function moveToViewportCenter(page: Page, steps = 8): Promise<void> {
	const { height, width } = viewportSize(page);
	await page.mouse.move(width / 2, height / 2, { steps });
}

/** Pointer parked at the left edge, clear of the player (clean opening beats). */
export async function parkPointerAtLeftEdge(page: Page, steps = 8): Promise<void> {
	const { height } = viewportSize(page);
	await page.mouse.move(10, height / 2, { steps });
}

/**
 * A length authored against the 720-tall canvas, in this clip's viewport
 * pixels: scroll distances and other page measurements scale with the frame,
 * so a hardcoded 720-era value would under-scroll a 1080p recording.
 */
export function scaleFrom720(page: Page, pixels: number): number {
	return Math.round((pixels * viewportSize(page).height) / 720);
}

/**
 * Geometry of the recording viewport. The recorder sets the context viewport
 * to the clip's record size (runScenario's DEFAULT_RECORD_SIZE: 1920x1080),
 * so coordinates derived here land where they did on the authored 1280x720
 * canvas. The fallback covers a call made before the first navigation, when
 * Playwright still reports its own default.
 */
export function viewportSize(page: Page): { height: number; width: number } {
	return page.viewportSize() ?? { height: 720, width: 1280 };
}
