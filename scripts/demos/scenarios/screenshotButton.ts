import type { Page } from "@playwright/test";

import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { defaultScreenshotFilenameTemplate } from "@/src/utils/format/filenameTemplate";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

/**
 * Shared capture beat for the filename-setting clips: placement pinned left,
 * `saveAs: "both"` so the feature's own success tooltip is the on-camera
 * proof (the silent file path alone shows nothing), a real pointer click,
 * tooltip asserted first (short-lived), then the download awaited and its
 * suggested filename returned for the calling clip's hard gate.
 */
async function captureScreenshot(page: Page, configCaption: string): Promise<string> {
	await setOption(page, "screenshotButton.button.placement", placementRecord.left);
	await setOption(page, "screenshotButton.saveAs", "both");
	await enableFeature(page, "screenshotButton.button.enabled");
	await showCaption(page, configCaption);
	await page.waitForTimeout(2000);

	await ensurePlayerControlsVisible(page, "watch");
	await expectFeatureButtonToBeTruthy(page, "yte-feature-screenshotButton-button");
	const button = page.locator("#yte-feature-screenshotButton-button");
	const box = await button.boundingBox();
	if (!box) throw new Error("screenshot button has no bounding box");

	await hideCaption(page);
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
	await page.waitForTimeout(900);

	const downloadPromise = page.waitForEvent("download", { timeout: 15_000 });
	await page.mouse.down();
	await page.waitForTimeout(140);
	await page.mouse.up();
	await showCaption(page, "The tooltip confirms the clipboard copy");
	await expect(page.locator("#yte-feature-screenshotButton-tooltip")).toBeVisible({
		timeout: 5_000
	});
	const download = await downloadPromise;
	return download.suggestedFilename();
}

export const screenshotButton: FeatureDemo<"screenshotButton"> = {
	/**
	 * Screenshot button:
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
	base: {
		caption: "Screenshot button",
		id: "screenshotButton",
		pageType: "watch",
		run: async (page) => {
			await setOption(page, "screenshotButton.button.placement", placementRecord.left);
			await setOption(page, "screenshotButton.saveAs", "both");
			await enableFeature(page, "screenshotButton.button.enabled");
			// Config beat: both outputs are on, so the tooltip reads as proof.
			await showCaption(page, "Saves to a file and to the clipboard");
			// Dwell: everything up to the hide runs fast, so the caption
			// needs a fixed beat of its own.
			await page.waitForTimeout(2000);

			await ensurePlayerControlsVisible(page, "watch");
			await expectFeatureButtonToBeTruthy(page, "yte-feature-screenshotButton-button");
			const button = page.locator("#yte-feature-screenshotButton-button");
			const box = await button.boundingBox();
			if (!box) throw new Error("screenshot button has no bounding box");

			// Caption off: the pointer work sits on the control bar.
			await hideCaption(page);

			// Hover beat: the pointer lands on the button and sits there, so the
			// highlight (and the button tooltip) read before anything happens.
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
			await page.waitForTimeout(900);

			// Real click: down, hold long enough for the pressed frame, up.
			const downloadPromise = page.waitForEvent("download", { timeout: 15_000 });
			await page.mouse.down();
			await page.waitForTimeout(140);
			await page.mouse.up();
			// The tooltip is the on-camera proof; narrate it while it lives.
			await showCaption(page, "The tooltip confirms the clipboard copy");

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
			await hideCaption(page);
		},
		siteKey: "screenshot-button"
	},
	featureId: "screenshotButton",
	settings: {
		"screenshotButton.dateFormat": {
			caption: "Screenshot date format",
			id: "screenshotDateFormat",
			pageType: "watch",
			run: async (page) => {
				// The shipped default template, pinned so the date tail is the only variable.
				await setOption(page, "screenshotButton.filename", defaultScreenshotFilenameTemplate);
				await setOption(page, "screenshotButton.dateFormat", "date");
				const filename = await captureScreenshot(page, "The date format shapes the file name");
				// Hard gate: YYYY-MM-DD tail before the extension (the iso default appends a time).
				expect(filename).toMatch(/-\d{4}-\d{2}-\d{2}\.png$/);
				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "date-format"
		},
		"screenshotButton.filename": {
			caption: "Screenshot file name template",
			id: "screenshotFileName",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "screenshotButton.filename", "myshot-{date}");
				const filename = await captureScreenshot(
					page,
					"The file name template names every screenshot"
				);
				// Hard gate: the custom template prefix lands verbatim in the file name.
				expect(filename).toMatch(/^myshot-.+\.png$/);
				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "screenshot-file-name-template"
		},
		"screenshotButton.format": {
			caption: "Screenshot format",
			id: "screenshotFormat",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "screenshotButton.format", "jpeg");
				const filename = await captureScreenshot(page, "Screenshots save as JPEG files");
				// Hard gate: the written file carries the chosen format's extension.
				expect(filename).toMatch(/\.(jpe?g)$/i);
				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "screenshot-format"
		},
		/**
		 * Screenshot save type (clipboard): the feature's own success tooltip
		 * is the visible proof the clipboard path ran — and unlike the silent
		 * `file` mode, this is feedback a viewer can actually see. Hard gate on
		 * top: the clipboard really holds an image blob.
		 */
		"screenshotButton.saveAs": {
			caption: "Save screenshots to the clipboard",
			id: "screenshotSaveType",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "screenshotButton.button.placement", placementRecord.left);
				await setOption(page, "screenshotButton.saveAs", "clipboard");
				await enableFeature(page, "screenshotButton.button.enabled");
				// Config beat: clipboard only, so the silent file path stays out.
				await showCaption(page, "Save type is clipboard only, no file download");
				// Dwell: everything up to the hide runs fast, so the caption
				// needs a fixed beat of its own.
				await page.waitForTimeout(2000);

				await ensurePlayerControlsVisible(page, "watch");
				await expectFeatureButtonToBeTruthy(page, "yte-feature-screenshotButton-button");
				const button = page.locator("#yte-feature-screenshotButton-button");
				const box = await button.boundingBox();
				if (!box) throw new Error("screenshot button has no bounding box");

				// Caption off: the pointer work sits on the control bar.
				await hideCaption(page);

				await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
				await page.waitForTimeout(900);

				await page.mouse.down();
				await page.waitForTimeout(140);
				await page.mouse.up();
				// The tooltip is the on-camera proof; narrate it while it lives.
				await showCaption(page, "The tooltip confirms the clipboard copy");

				// The feature's own success tooltip — short-lived, so asserted first.
				await expect(page.locator("#yte-feature-screenshotButton-tooltip")).toBeVisible({
					timeout: 5_000
				});
				// Hard gate: the clipboard really received an image. Polled
				// rather than read once: the write resolves before the tooltip,
				// but the read can still observe the clipboard a beat behind it
				// (observed deterministically under headless=chrome).
				await expect
					.poll(
						async () =>
							page.evaluate(async () => {
								const items = await navigator.clipboard.read();
								const blob = items[0]?.types[0] ? await items[0].getType(items[0].types[0]) : null;
								return blob ? blob.size : 0;
							}),
						{ timeout: 5_000 }
					)
					.toBeGreaterThan(0);

				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "screenshot-save-type"
		},
		"screenshotButton.timestampFormat": {
			caption: "Screenshot timestamp format",
			id: "screenshotTimestampFormat",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "screenshotButton.filename", "ts-{video timestamp}");
				await setOption(page, "screenshotButton.timestampFormat", "mmss");
				await setOption(page, "screenshotButton.timestampSeparator", "hyphen");
				const filename = await captureScreenshot(page, "The timestamp format shapes the file name");
				// Hard gate: MM-SS two-group timestamp (hhmmss would carry a third group).
				expect(filename).toMatch(/^ts-\d{2}-\d{2}\.png$/);
				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "video-timestamp-format"
		},
		"screenshotButton.timestampSeparator": {
			caption: "Screenshot timestamp separator",
			id: "screenshotTimestampSeparator",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "screenshotButton.filename", "ts-{video timestamp}");
				await setOption(page, "screenshotButton.timestampFormat", "hhmmss");
				await setOption(page, "screenshotButton.timestampSeparator", "colon");
				const filename = await captureScreenshot(
					page,
					"The separator shapes the timestamp in the name"
				);
				// Hard gate: the colon separator survives formatting, then the filename
				// sanitizer turns it into "_" on Windows (auto would be hyphens here),
				// so underscore groups prove the colon path actually ran.
				expect(filename).toMatch(/^ts-\d{2}_\d{2}_\d{2}\.png$/);
				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "timestamp-separator"
		}
	}
};
