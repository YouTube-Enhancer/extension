import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Flip video vertically: the twin of the horizontal
 * demo — same featureId `flipVideoButtons`, so the emit step numbers the
 * pair `-1`/`-2`. Gate is the inline transform, axis swapped.
 */
export const flipVideoVertical: DemoScenario = {
	caption: "Flip video vertically",
	featureId: "flipVideoButtons",
	id: "flipVideoVertical",
	pageType: "watch",
	run: async (page) => {
		await setOption(
			page,
			"flipVideoButtons.buttons.flipVideoVerticalButton.placement",
			placementRecord.left
		);
		await enableFeature(page, "flipVideoButtons.buttons.flipVideoVerticalButton.enabled");

		// Narrate setup while the button attaches.
		await showCaption(page, "Flip button appears in the control bar");
		await ensurePlayerControlsVisible(page, "watch");
		await expectFeatureButtonToBeTruthy(page, "yte-feature-flipVideoVerticalButton-button");
		const button = page.locator("#yte-feature-flipVideoVerticalButton-button");
		const box = await button.boundingBox();
		if (!box) throw new Error("flip button has no bounding box");

		// Dwell so the caption is readable before the pointer takes over.
		await page.waitForTimeout(2200);
		// Caption off before the pointer works the control bar.
		await hideCaption(page);
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await page.waitForTimeout(1300);

		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();

		// The transform lands with the click; caption up while the gate runs.
		await showCaption(page, "Video turns upside down");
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
			.toBe("scale(1, -1)");

		await page.waitForTimeout(3000);
		await hideCaption(page);
	},
	siteKey: "flip-video-vertically-button"
};
