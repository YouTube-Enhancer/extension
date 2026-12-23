import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { deepDarkCssID } from "@/src/utils/constants";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";
import { parkPointerAtLeftEdge } from "../viewport";

/** A background color unmistakably different from YouTube's near-black default. */
const CUSTOM_BACKGROUND = "#4a1420";

/**
 * Deep Dark theme: the whole page restyles when the
 * feature injects its preset `<style>`. The gate is that style tag existing
 * (the same proof the spec uses); the visual before/after is the demo.
 */
export const deepDarkCSS: FeatureDemo<"deepDarkCSS"> = {
	base: {
		caption: "Deep Dark theme",
		id: "deepDarkCSS",
		pageType: "watch",
		run: async (page) => {
			// Clean opening beat: pointer off the player so no controls float over
			// the "before" state.
			await parkPointerAtLeftEdge(page);
			await showCaption(page, "The page opens on YouTube's default dark theme");
			await page.waitForTimeout(2400);

			// Caption the restyle as it lands on camera.
			await showCaption(page, "The Deep Dark preset restyles the whole page");
			await enableFeature(page, "deepDarkCSS.enabled");

			// Sanity gate: the injected style tag is the feature's whole effect.
			await expect
				.poll(async () => page.locator(`#${deepDarkCssID}`).count(), { timeout: 10_000 })
				.toBe(1);

			// Trailing beat: let the restyled page sit on camera.
			await page.waitForTimeout(2400);
			await hideCaption(page);
		},
		siteKey: "deep-dark-theme"
	},
	featureId: "deepDarkCSS",
	settings: {
		/**
		 * Deep dark custom colors (the setting pages the on/off demo never
		 * touched): pick the Custom preset with a maroon background, enable,
		 * and the whole UI recolors on camera. Gates on all three layers: the
		 * style tag injects, the stylesheet carries the chosen hex, and the
		 * `:root` variable actually reads back — so the clip cannot pass on a
		 * style that exists but never applied.
		 */
		"deepDarkCSS.colors.mainBackground": {
			caption: "Custom theme colors",
			id: "deepDarkColors",
			pageType: "home",
			run: async (page) => {
				const style = page.locator("#yte-deep-dark-css");
				const mainBackgroundVar = () =>
					page.evaluate(() =>
						getComputedStyle(document.documentElement).getPropertyValue("--main-background")
					);

				// Non-vacuity: no theme injected yet, and the variable is unset.
				await expect(style).not.toBeAttached({ timeout: 5_000 });
				await showCaption(page, "Default theme, no custom colors yet");
				await page.waitForTimeout(2200);

				await setOption(page, "deepDarkCSS.preset", "Custom");
				await setOption(page, "deepDarkCSS.colors.mainBackground", CUSTOM_BACKGROUND);
				// Caption the recolor while the gates prove it applied.
				await showCaption(page, "The custom colors recolor the whole UI");
				await enableFeature(page, "deepDarkCSS.enabled");

				await expect(style).toBeAttached({ timeout: 10_000 });
				await expect.poll(() => style.textContent() ?? "", { timeout: 10_000 }).toContain("4a1420");
				await expect.poll(mainBackgroundVar, { timeout: 10_000 }).toContain("4a1420");

				// The recolored UI holds on camera.
				await page.waitForTimeout(4200);
				await hideCaption(page);
			},
			siteKey: "select-theme"
		}
	}
};
