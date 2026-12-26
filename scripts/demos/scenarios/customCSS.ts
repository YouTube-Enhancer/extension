import type { Page } from "@playwright/test";

import { disableFeature, enableFeature, setOption } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Snippets target the probed current Shorts DOM (2026-12-25): the action
 * rail's like button is `like-button-view-model` wrapping a toggle button
 * whose `aria-pressed` carries the state, and its icon `svg` inherits fill
 * from the wrapper div's inline `fill: currentcolor`, so the rule sets both
 * color and fill on the svg itself. (The retired mock's January chain broke
 * when YouTube renamed `yt-spec-button-shape-next__icon` to
 * `ytSpecButtonShapeNextIcon` and dropped the dislike button entirely.)
 */
const GREEN_CODE =
	'like-button-view-model button[aria-pressed="true"] svg { color: rgb(0, 200, 0) !important; fill: rgb(0, 200, 0) !important; }';
const BLUE_CODE =
	'like-button-view-model button[aria-pressed="true"] svg { color: rgb(0, 140, 255) !important; fill: rgb(0, 140, 255) !important; }';
/** The feature's style element (customCSS spec probes `#yte-custom-css` by this id). */
const STYLE_ID = "yte-custom-css";
const GREEN_FILL = "rgb(0, 200, 0)";
const BLUE_FILL = "rgb(0, 140, 255)";

type LikeIconState = {
	/** Computed fill of the like icon's svg; null while the rail has not rendered. */
	fill: null | string;
	/** The toggle button's pressed state; null while it has not rendered. */
	pressed: null | string;
};

/** A real click on the like button (center of the custom element, per the probe's staging). */
async function clickLikeButton(page: Page): Promise<void> {
	const like = page.locator("like-button-view-model").first();
	const box = await like.boundingBox();
	if (!box) throw new Error("like button has no bounding box");
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
	await page.waitForTimeout(600);
	await page.mouse.down();
	await page.waitForTimeout(140);
	await page.mouse.up();
}

/**
 * Presses Like when it is not already pressed. The fixture short's starting
 * state is not deterministic (probed both ways across runs; the click state
 * persists in the runner profile), so the clips drive to the pressed state
 * explicitly instead of assuming it.
 */
async function ensureLikePressed(page: Page): Promise<void> {
	const state = await readLikeIcon(page);
	if (state.pressed !== "true") await clickLikeButton(page);
}

/** The like icon's fill and pressed state, read off the probed toggle button and its svg. */
function readLikeIcon(page: Page): Promise<LikeIconState> {
	return page.evaluate(() => {
		const button = document.querySelector("like-button-view-model button");
		const svg = button?.querySelector("svg");
		return {
			fill: svg ? getComputedStyle(svg).fill : null,
			pressed: button?.getAttribute("aria-pressed") ?? null
		};
	});
}

/**
 * Custom CSS: the configured code is stored, then injected as the
 * `#yte-custom-css` style element (the spec's probe), so a rule of your own
 * can react to YouTube's state — here the Shorts like button's pressed
 * state, which no built-in feature can touch. Pressed, the icon takes the
 * snippet's fill; unpressed, the color leaves with the attribute (`svg`
 * inherits the wrapper's `fill: currentcolor`). The code clip edits the
 * snippet live and the pressed icon takes the new color (`onConfigChange`
 * swaps the style element, the spec's update beat). Gates are the style
 * element's text plus the svg's computed fill following the pressed state,
 * so each fails by name when the rule did not land. Both clips set
 * `skipPlaybackCheck`: the shorts fixture's player never settles a real
 * play, and the mechanism here is DOM state, not playback.
 */
export const customCSS: FeatureDemo<"customCSS"> = {
	base: {
		caption: "Custom CSS",
		id: "customCSS",
		pageType: "shorts",
		run: async (page) => {
			// Pinned off first, and the code stored before the enable injects it
			// (the spec's setup order). Control: while disabled, storing the
			// code must not inject the style element (the spec's guard beat).
			await disableFeature(page, "customCSS.enabled");
			await setOption(page, "customCSS.code", GREEN_CODE);
			await expect
				.poll(async () => page.locator(`#${STYLE_ID}`).count(), { timeout: 5_000 })
				.toBe(0);

			await showCaption(page, "Your CSS turns the pressed Like icon green");
			await page.waitForTimeout(2000);
			await hideCaption(page);

			await enableFeature(page, "customCSS.enabled");
			// Sanity gate: the exact configured code is in the style element...
			await expect
				.poll(async () => page.locator(`#${STYLE_ID}`).textContent(), { timeout: 15_000 })
				.toBe(GREEN_CODE);
			// ...and once pressed, the icon actually carries the rule's fill.
			await ensureLikePressed(page);
			await expect
				.poll(() => readLikeIcon(page), { timeout: 15_000 })
				.toMatchObject({
					fill: GREEN_FILL,
					pressed: "true"
				});

			// Unpress: the attribute flips and the green must leave with it.
			await clickLikeButton(page);
			await expect
				.poll(
					async () => {
						const state = await readLikeIcon(page);
						return state.pressed === "false" && state.fill !== GREEN_FILL && state.fill !== null;
					},
					{ timeout: 15_000 }
				)
				.toBe(true);
			await showCaption(page, "Unpress Like and the green goes away");
			await page.waitForTimeout(2200);
			await hideCaption(page);

			// Press again: the color returns with the state (final gate).
			await clickLikeButton(page);
			await expect
				.poll(() => readLikeIcon(page), { timeout: 15_000 })
				.toMatchObject({
					fill: GREEN_FILL,
					pressed: "true"
				});
			await showCaption(page, "Press it again and green comes back");
			await page.waitForTimeout(2600);
			await hideCaption(page);
		},
		siteKey: "custom-css",
		skipPlaybackCheck: true
	},
	featureId: "customCSS",
	settings: {
		"customCSS.code": {
			caption: "CSS code",
			id: "customCssCode",
			pageType: "shorts",
			run: async (page) => {
				// Control: the green snippet is live on the pressed icon.
				await disableFeature(page, "customCSS.enabled");
				await setOption(page, "customCSS.code", GREEN_CODE);
				await enableFeature(page, "customCSS.enabled");
				await ensureLikePressed(page);
				await expect
					.poll(() => readLikeIcon(page), { timeout: 15_000 })
					.toMatchObject({
						fill: GREEN_FILL,
						pressed: "true"
					});

				await showCaption(page, "Editing the code recolors the pressed icon live");
				await page.waitForTimeout(2200);
				await hideCaption(page);

				// The whole change is the code write: the style element swaps to
				// the blue snippet and the same pressed icon takes the new fill.
				await setOption(page, "customCSS.code", BLUE_CODE);
				await expect
					.poll(async () => page.locator(`#${STYLE_ID}`).textContent(), { timeout: 15_000 })
					.toBe(BLUE_CODE);
				await expect
					.poll(() => readLikeIcon(page), { timeout: 15_000 })
					.toMatchObject({
						fill: BLUE_FILL,
						pressed: "true"
					});

				// Trailing beat: the blue icon reads on camera behind the caption.
				await showCaption(page, "Same button, new CSS, new color");
				await page.waitForTimeout(3000);
				await hideCaption(page);
			},
			siteKey: "css-code",
			skipPlaybackCheck: true
		}
	}
};
