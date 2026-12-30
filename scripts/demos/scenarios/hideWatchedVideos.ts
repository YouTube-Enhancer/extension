import { HIDDEN_ATTRIBUTE } from "@/src/features/hideWatchedVideos/constants";
import { enableFeature, setFeatureValue } from "@/src/utils/_tests/features";
import { installFixtureHTML } from "@/src/utils/_tests/fixtureHtml";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Hide watched videos: two staged search cards carry YouTube's own thumbnail progress bars, one
 * finished (97%) and one half watched (50%). Enabling the feature at the default 95% threshold
 * hides the finished card on camera while the partly watched one stays. Cards are injected
 * because a recording account's feed cannot be guaranteed to carry a finished video; the bar
 * markup is the exact overlay YouTube renders over a watched thumbnail.
 */
export const hideWatchedVideos: DemoScenario = {
	caption: "Hide watched videos",
	featureId: "hideWatchedVideos",
	id: "hideWatchedVideos",
	pageType: "search",
	run: async (page) => {
		await installFixtureHTML(page);
		await page.evaluate(() => {
			const stage = document.createElement("div");
			stage.id = "yte-demo-hide-watched-stage";
			stage.style.cssText =
				"display: flex; gap: 16px; position: absolute; top: 84px; left: 16px; z-index: 9999;";
			document.body.appendChild(stage);
			for (const [id, percent, title] of [
				["yte-demo-watched-finished", 97, "Finished video"],
				["yte-demo-watched-partial", 50, "Half watched video"]
			] as const) {
				const card = document.createElement("ytd-video-renderer");
				card.id = id;
				stage.appendChild(card);
				setFixtureHTML(
					card,
					`<div style="position: relative; width: 320px; height: 180px; background: #212121;">` +
						`<ytd-thumbnail-overlay-progress-bar-renderer style="position: absolute; left: 0; right: 0; bottom: 0;">` +
						`<div id="progress" style="width: ${percent}%;"></div>` +
						`</ytd-thumbnail-overlay-progress-bar-renderer></div>` +
						`<div style="color: #fff; padding-top: 8px;">${title}</div>`
				);
			}
		});

		// Narration: both cards are on screen, the finished one's bar nearly full.
		await showCaption(page, "Finished videos keep showing up in the feed");
		await page.waitForTimeout(2000);

		await showCaption(page, "Hide watched videos removes the finished ones");
		// Dwell: the enable and its gate run fast, so the caption needs a beat of its own.
		await page.waitForTimeout(2000);
		await enableFeature(page, "hideWatchedVideos.enabled");

		// The gate is the feature's own hidden mark on the finished card: no mark, no hide.
		await expect
			.poll(
				() =>
					page.evaluate(
						(hiddenAttribute) =>
							document.getElementById("yte-demo-watched-finished")?.hasAttribute(hiddenAttribute) ??
							false,
						HIDDEN_ATTRIBUTE
					),
				{ timeout: 15_000 }
			)
			.toBe(true);

		await showCaption(page, "Partly watched videos stay where they are");
		await page.waitForTimeout(2600);

		// Shown-times stage: the same never-clicked video rendered twice in the feed
		// crosses the shown threshold and disappears on the second showing.
		await setFeatureValue(page, "hideWatchedVideos.shownThreshold", 2);
		await showCaption(page, "Videos shown again and again without a click disappear too");
		const stageShownCard = (id: string) =>
			page.evaluate((cardId) => {
				const stage = document.getElementById("yte-demo-hide-watched-stage");
				if (!stage) throw new Error("demo stage missing");
				const card = document.createElement("ytd-video-renderer");
				card.id = cardId;
				stage.appendChild(card);
				setFixtureHTML(
					card,
					`<div style="position: relative; width: 320px; height: 180px; background: #212121;"></div>` +
						`<a href="/watch?v=yteDemoShown1" style="color: #fff;">Repeatedly shown video</a>`
				);
			}, id);
		await stageShownCard("yte-demo-shown-first");
		await page.waitForTimeout(1500);
		await page.evaluate(() => document.getElementById("yte-demo-shown-first")?.remove());
		await stageShownCard("yte-demo-shown-second");
		await expect
			.poll(
				() =>
					page.evaluate(
						(hiddenAttribute) =>
							document.getElementById("yte-demo-shown-second")?.hasAttribute(hiddenAttribute) ??
							false,
						HIDDEN_ATTRIBUTE
					),
				{ timeout: 15_000 }
			)
			.toBe(true);

		// Music stage: a finished music video (dQw4w9WgXcQ is category Music) stays visible
		// however full its bar is, because songs get replayed.
		await showCaption(page, "Music videos stay put, however often you replay them");
		await page.evaluate(() => {
			const stage = document.getElementById("yte-demo-hide-watched-stage");
			if (!stage) throw new Error("demo stage missing");
			const card = document.createElement("ytd-video-renderer");
			card.id = "yte-demo-music-card";
			stage.appendChild(card);
			setFixtureHTML(
				card,
				`<div style="position: relative; width: 320px; height: 180px; background: #212121;">` +
					`<ytd-thumbnail-overlay-progress-bar-renderer style="position: absolute; left: 0; right: 0; bottom: 0;">` +
					`<div id="progress" style="width: 97%;"></div>` +
					`</ytd-thumbnail-overlay-progress-bar-renderer></div>` +
					`<a href="/watch?v=dQw4w9WgXcQ" style="color: #fff;">Finished music video</a>`
			);
		});
		// The category lookup resolves during this dwell; the card must never take the mark.
		await page.waitForTimeout(3000);
		await expect
			.poll(
				() =>
					page.evaluate(
						(hiddenAttribute) =>
							document.getElementById("yte-demo-music-card")?.hasAttribute(hiddenAttribute) ??
							false,
						HIDDEN_ATTRIBUTE
					),
				{ timeout: 15_000 }
			)
			.toBe(false);

		// Trailing beat: pad past the 4 s floor (the gates resolve fast).
		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	siteKey: "hide-watched-videos"
};
