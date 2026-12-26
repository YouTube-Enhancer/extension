import { type DeepDarkPreset, deepDarkPresets } from "@/src/deepDarkPresets";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { deepDarkCssID } from "@/src/utils/constants";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { parkPointerAtLeftEdge } from "../viewport";

/**
 * Per-preset Deep Dark posters: one still per preset option on the same
 * watch page, so the website can render a theme gallery. Custom is
 * excluded: it has no fixed look (it shows whatever colors the user
 * picked), so a poster for it would only capture the defaults.
 * Clip ids must stay string literals in this file: the scenario hash
 * finds a clip's inputs by scanning scenario files for `id: "<id>"`.
 */
const PRESET_STILLS: { id: string; preset: Exclude<DeepDarkPreset, "Custom"> }[] = [
	{ id: "deepDarkCSS-preset-9anime", preset: "9anime" },
	{ id: "deepDarkCSS-preset-adapta-breath-nokto", preset: "Adapta-Breath-Nokto" },
	{ id: "deepDarkCSS-preset-adapta-nokto", preset: "Adapta-Nokto" },
	{ id: "deepDarkCSS-preset-arc-dark", preset: "Arc-Dark" },
	{ id: "deepDarkCSS-preset-black-and-white", preset: "Black-and-White" },
	{ id: "deepDarkCSS-preset-breeze-dark", preset: "Breeze-Dark" },
	{ id: "deepDarkCSS-preset-catppuccin-mocha", preset: "Catppuccin-Mocha" },
	{ id: "deepDarkCSS-preset-deep-dark", preset: "Deep-Dark" },
	{ id: "deepDarkCSS-preset-discord", preset: "Discord" },
	{ id: "deepDarkCSS-preset-dracula", preset: "Dracula" },
	{ id: "deepDarkCSS-preset-firefox-57", preset: "Firefox-57" },
	{ id: "deepDarkCSS-preset-firefox-alpenglow-dark", preset: "Firefox-Alpenglow-Dark" },
	{ id: "deepDarkCSS-preset-firefox-dark", preset: "Firefox-Dark" },
	{ id: "deepDarkCSS-preset-firefox-dark-91", preset: "Firefox-Dark-91" },
	{ id: "deepDarkCSS-preset-gruvbox-dark", preset: "Gruvbox-Dark" },
	{ id: "deepDarkCSS-preset-gruvbox-light", preset: "Gruvbox-Light" },
	{ id: "deepDarkCSS-preset-havocos", preset: "HavocOS" },
	{ id: "deepDarkCSS-preset-inspired-dark", preset: "Inspired-Dark" },
	{ id: "deepDarkCSS-preset-jisho", preset: "Jisho" },
	{ id: "deepDarkCSS-preset-mint-y-dark", preset: "Mint-Y-Dark" },
	{ id: "deepDarkCSS-preset-nierautomata-dark", preset: "NierAutomata-Dark" },
	{ id: "deepDarkCSS-preset-nierautomata-light", preset: "NierAutomata-Light" },
	{ id: "deepDarkCSS-preset-orange", preset: "Orange" },
	{ id: "deepDarkCSS-preset-solarized-dark", preset: "Solarized-Dark" },
	{ id: "deepDarkCSS-preset-solarized-light", preset: "Solarized-Light" },
	{ id: "deepDarkCSS-preset-ubuntu-grey", preset: "Ubuntu-Grey" },
	{ id: "deepDarkCSS-preset-ubuntu-purple", preset: "Ubuntu-Purple" },
	{ id: "deepDarkCSS-preset-vertex-dark", preset: "Vertex-Dark" },
	{ id: "deepDarkCSS-preset-yellow", preset: "Yellow" },
	{ id: "deepDarkCSS-preset-yellow-2", preset: "Yellow-2" },
	{ id: "deepDarkCSS-preset-youtube-dark", preset: "YouTube-Dark" }
];

/** The preset's main color token (the injected stylesheet carries it verbatim). */
function mainColorToken(preset: Exclude<DeepDarkPreset, "Custom">): string {
	const match = /--main-color:\s*(#[0-9a-fA-F]+)/.exec(deepDarkPresets[preset]);
	if (!match?.[1]) throw new Error(`deepDarkPresetStills: preset ${preset} has no hex main color`);
	return match[1].toLowerCase();
}

function presetStill(entry: (typeof PRESET_STILLS)[number]): DemoScenario {
	const token = mainColorToken(entry.preset);
	return {
		alt: `${entry.preset} Deep Dark theme on a YouTube watch page`,
		caption: `${entry.preset} Deep Dark theme`,
		featureId: "deepDarkCSS",
		id: entry.id,
		kind: "still",
		pageType: "watch",
		run: async (page) => {
			await setOption(page, "deepDarkCSS.preset", entry.preset);
			await enableFeature(page, "deepDarkCSS.enabled");
			const style = page.locator(`#${deepDarkCssID}`);
			await expect(style).toBeAttached({ timeout: 15_000 });
			await expect
				.poll(async () => (await style.textContent())?.toLowerCase() ?? "", {
					timeout: 15_000
				})
				.toContain(token);
			await parkPointerAtLeftEdge(page);
			await page.waitForTimeout(900);
		},
		siteKey: "select-theme"
	};
}

export const deepDarkPresetStills: DemoScenario[] = PRESET_STILLS.map(presetStill);
