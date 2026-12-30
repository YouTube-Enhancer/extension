import { expectFeatureButtonToBeTruthy } from "@/src/utils/_tests/assertions";
import { placementRecord } from "@/src/utils/_tests/constants";
import { enableFeature, setOption } from "@/src/utils/_tests/features";
import { ensurePlayerControlsVisible } from "@/src/utils/_tests/pageSetup";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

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
		/**
		 * Screenshot subfolder: with a Downloads-relative folder configured the
		 * file side goes through the background downloads API (an anchor save
		 * would strip the folder), while the clipboard side is unchanged - so
		 * "both" keeps the visible tooltip proof and the hard gate reads the
		 * completed downloads-API entry (its data URL is what sets it apart
		 * from an anchor save; the landing path is renamed by the harness, and
		 * the exact subfolder path itself is pinned by unit tests).
		 */
		"screenshotButton.saveDir": {
			caption: "Screenshots land in a Downloads subfolder",
			id: "screenshotSaveDir",
			pageType: "watch",
			run: async (page) => {
				await setOption(page, "screenshotButton.button.placement", placementRecord.left);
				await setOption(page, "screenshotButton.saveAs", "both");
				await setOption(page, "screenshotButton.saveDir", "Screenshots");
				await enableFeature(page, "screenshotButton.button.enabled");
				// Config beat: the subfolder is set, so the save goes to Downloads/Screenshots.
				await showCaption(page, "Saving into the Downloads/Screenshots subfolder");
				await page.waitForTimeout(2000);

				await ensurePlayerControlsVisible(page, "watch");
				await expectFeatureButtonToBeTruthy(page, "yte-feature-screenshotButton-button");
				const button = page.locator("#yte-feature-screenshotButton-button");
				const box = await button.boundingBox();
				if (!box) throw new Error("screenshot button has no bounding box");

				await hideCaption(page);

				await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
				await page.waitForTimeout(900);

				await page.mouse.down();
				await page.waitForTimeout(140);
				await page.mouse.up();
				await showCaption(page, "The tooltip confirms the clipboard copy");

				// Gate 1 (visible): the feature's own clipboard success tooltip.
				await expect(page.locator("#yte-feature-screenshotButton-tooltip")).toBeVisible({
					timeout: 5_000
				});

				// Gate 2 (hard): a completed downloads-API screenshot entry landed.
				await expect
					.poll(
						async () => {
							const context = page.context();
							const worker =
								context.serviceWorkers()[0] ??
								(await context.waitForEvent("serviceworker", { timeout: 5000 }).catch(() => null));
							if (!worker) return false;
							const downloads = await worker
								.evaluate(async () => {
									const items = await chrome.downloads.search({
										limit: 10,
										orderBy: ["-startTime"]
									});
									return items
										.filter((item) => item.state === "complete")
										.map((item) => ({
											fileSize: item.fileSize,
											mime: item.mime,
											url: item.url
										}));
								})
								.catch(() => []);
							return downloads.some(
								(item) =>
									item.mime === "image/png" &&
									item.fileSize > 0 &&
									item.url.startsWith("data:image/")
							);
						},
						{ timeout: 15_000 }
					)
					.toBe(true);

				await page.waitForTimeout(2600);
				await hideCaption(page);
			},
			siteKey: "screenshot-button"
		}
	}
};
