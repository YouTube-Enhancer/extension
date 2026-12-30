import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Flip video horizontally: real click on the player button; the gate is
 * the inline transform the feature writes on the player's video element
 * (the spec's own `expectVideoTransform` idiom). Named for the action,
 * paired with flipVideoVertical — both belong to the `flipVideoButtons`
 * feature, so the emit step numbers them -1/-2 under that feature id.
 */
export const flipVideoHorizontal: DemoScenario = {
	caption: "Flip video horizontally",
	featureId: "flipVideoButtons",
	id: "flipVideoHorizontal",
	pageType: "watch",
	run: async (page) => {
		await setOption(
			page,
			"flipVideoButtons.buttons.flipVideoHorizontalButton.placement",
			placementRecord.left
		);
		await enableFeature(page, "flipVideoButtons.buttons.flipVideoHorizontalButton.enabled");

		// Narrate setup while the button attaches.
		await showCaption(page, "Flip button appears in the control bar");
		await ensurePlayerControlsVisible(page, "watch");
		await expectFeatureButtonToBeTruthy(page, "yte-feature-flipVideoHorizontalButton-button");
		const button = page.locator("#yte-feature-flipVideoHorizontalButton-button");
		const box = await button.boundingBox();
		if (!box) throw new Error("flip button has no bounding box");

		// Dwell so the caption is readable before the pointer takes over.
		await page.waitForTimeout(2200);
		// Caption off before the pointer works the control bar.
		await hideCaption(page);
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await page.waitForTimeout(900);

		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();

		// The transform lands with the click; caption up while the gate runs.
		await showCaption(page, "Video mirrors left to right");
		await expect
			.poll(
				() =>
					page.evaluate(
						() =>
							document.querySelector<HTMLVideoElement>("#movie_player video.html5-main-video")
								?.style.transform ?? null
					),
				{ timeout: 5_000 }
			)
			.toBe("scale(-1, 1)");

		await page.waitForTimeout(2200);
		// Caption off before the pointer works the control bar again.
		await hideCaption(page);

		// Flip-back beat: the same click un-flips, proving the toggle both ways.
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await page.waitForTimeout(900);
		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();

		await showCaption(page, "Clicking again flips it back");
		await expect
			.poll(
				() =>
					page.evaluate(
						() =>
							document.querySelector<HTMLVideoElement>("#movie_player video.html5-main-video")
								?.style.transform ?? null
					),
				{ timeout: 5_000 }
			)
			.not.toBe("scale(-1, 1)");

		await page.waitForTimeout(2000);
		await hideCaption(page);
	},
	siteKey: "flip-video-horizontally-button"
};
