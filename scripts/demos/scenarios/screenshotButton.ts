import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { DemoScenario } from "../types";

/**
 * Screenshot button (plan 002 Step 8, reworked twice 2026-12-11):
 *
 * - The first recording used `clickFeatureButton`, which clicks synthetically
 *   via `evaluate` — the cursor never touched the button ("isn't actually
 *   clicked"). This version drives a real pointer: glide onto the button
 *   (hover highlight), then a physical mouse-down/up.
 * - The default `saveAs: "file"` is a SILENT download — nothing on camera
 *   ever changes ("doesn't show that it did something"). `saveAs: "both"`
 *   runs the feature's own clipboard path, whose success tooltip
 *   (`#yte-feature-screenshotButton-tooltip`) is real product feedback and
 *   the demo's visible proof. The download stays as the hard gate: both the
 *   tooltip AND a correctly-named file must land or the run fails.
 */
export const screenshotButton: DemoScenario = {
	caption: "Screenshot button",
	featureId: "screenshotButton",
	id: "screenshotButton",
	pageType: "watch",
	run: async (page) => {
		await setOption(page, "screenshotButton.button.placement", placementRecord.left);
		await setOption(page, "screenshotButton.saveAs", "both");
		await enableFeature(page, "screenshotButton.button.enabled");

		await ensurePlayerControlsVisible(page, "watch");
		await expectFeatureButtonToBeTruthy(page, "yte-feature-screenshotButton-button");
		const button = page.locator("#yte-feature-screenshotButton-button");
		const box = await button.boundingBox();
		if (!box) throw new Error("screenshot button has no bounding box");

		// Hover beat: the pointer lands on the button and sits there, so the
		// highlight (and the button tooltip) read before anything happens.
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
		await page.waitForTimeout(900);

		// Real click: down, hold long enough for the pressed frame, up.
		const downloadPromise = page.waitForEvent("download", { timeout: 15_000 });
		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.up();

		// Gate 1 (the visible one): the feature's own success tooltip, raised
		// by its clipboard path. Short-lived (~1.2 s), so it is asserted
		// first, before anything else can outwait it.
		await expect(page.locator("#yte-feature-screenshotButton-tooltip")).toBeVisible({
			timeout: 5_000
		});

		// Gate 2 (the hard one): the file must actually have been written.
		const download = await downloadPromise;
		expect(download.suggestedFilename()).toMatch(/^Screenshot-.+\.png$/);

		// Trailing beat: the tooltip's tail and whatever the click left on
		// camera settle before the video ends. Long enough to clear the
		// encoder's 4 s floor with room to spare (the first cut landed at
		// 3.3 s — every gate was fast).
		await page.waitForTimeout(2600);
	},
	siteKey: "screenshot-button"
};
