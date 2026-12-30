import type { Nullable } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import { addFeatureButton, getFeatureButton } from "@/src/features/buttonController";
import { getConfigOr } from "@/src/ui/configProvider";
import { createTooltip } from "@/src/utils/dom/tooltip";
import {
	defaultScreenshotFilenameTemplate,
	formatScreenshotDate,
	resolveFilenameTemplate
} from "@/src/utils/format/filenameTemplate";
import { normalizeScreenshotSaveDir } from "@/src/utils/format/saveDir";
import { sendContentToBackgroundMessage } from "@/src/utils/messaging";
import { getCurrentVideoId } from "@/src/utils/url";

import { metadata } from "./index.metadata";
import { buildScreenshotFilenameContext } from "./utils";

async function takeScreenshot(videoElement: HTMLVideoElement) {
	// Create a canvas element and get its context
	const canvas = document.createElement("canvas");
	const context = canvas.getContext("2d");
	// Set the dimensions of the canvas to the video's dimensions (fallback for unavailable streams)
	const videoWidth = videoElement.videoWidth || videoElement.offsetWidth || 640;
	const videoHeight = videoElement.videoHeight || videoElement.offsetHeight || 360;
	canvas.width = videoWidth;
	canvas.height = videoHeight;
	// Draw the video element onto the canvas
	if (!context) return;
	context.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
	// Wait for the options message and get the format from it
	const {
		dateFormat = "iso",
		filename = defaultScreenshotFilenameTemplate,
		format,
		saveAs,
		saveDir = "",
		timestampFormat = "auto",
		timestampSeparator = "auto"
	} = getConfigOr("screenshotButton", metadata.defaults);

	const copyToClipboard = async () => {
		const screenshotButton = getFeatureButton("screenshotButton");
		if (!screenshotButton) return;
		const { listener, remove } = createTooltip({
			direction: "up",
			element: screenshotButton,
			featureName: "screenshotButton",
			id: "yte-feature-screenshotButton-tooltip"
		});
		try {
			const mimeType = "image/png";
			const blob = await new Promise<Nullable<Blob>>((resolve) => canvas.toBlob(resolve, mimeType));
			if (!blob) throw new Error("canvas.toBlob produced no image data");
			const clipboardImage = new ClipboardItem({ [mimeType]: blob });
			await navigator.clipboard.write([clipboardImage]);
			// Announce success only once the write has resolved — a failed copy must not claim otherwise.
			screenshotButton.dataset.title = window.i18nextInstance.t(
				(translations) =>
					translations.pages.content.features.screenshotButton.extras.copiedToClipboard
			);
			listener();
			setTimeout(() => {
				remove();
			}, 1200);
		} catch (err) {
			remove();
			console.error("[screenshotButton] Failed to copy screenshot to clipboard:", err);
		}
	};

	const saveToFile = async () => {
		const mimeType = `image/${format}`;
		const blob = await new Promise<Nullable<Blob>>((resolve) => canvas.toBlob(resolve, mimeType));
		if (!blob) throw new Error("canvas.toBlob produced no image data");
		const videoId = getCurrentVideoId() ?? "";
		const context = await buildScreenshotFilenameContext(
			videoElement,
			{
				date: formatScreenshotDate(new Date(), dateFormat),
				extension: format,
				resolution: `${videoWidth}x${videoHeight}`,
				videoId
			},
			timestampFormat,
			timestampSeparator
		);
		const name =
			resolveFilenameTemplate(filename, context) ??
			resolveFilenameTemplate(defaultScreenshotFilenameTemplate, context) ??
			`Screenshot-${videoId}-${context.date}`;
		const downloadName = name.toLowerCase().endsWith(`.${format.toLowerCase()}`)
			? name
			: `${name}.${format}`;
		const normalizedSaveDir = normalizeScreenshotSaveDir(saveDir);
		if (normalizedSaveDir === null) {
			// The settings UI flags this, but a value written around it must not turn
			// into a traversal: refuse the file save instead of guessing a folder.
			console.error(
				`[screenshotButton] Ignoring invalid screenshot subfolder "${saveDir}": use a folder relative to Downloads.`
			);
			return;
		}
		if (normalizedSaveDir) {
			// An anchor download sanitizes "/" out of the file name, so a subfolder
			// only survives through the background worker's downloads API. The blob
			// URL is unusable there, so the canvas crosses as a data URL and the
			// worker rebuilds "<subfolder>/<file name>" from the stored config.
			await sendContentToBackgroundMessage("downloadScreenshot", {
				dataUrl: canvas.toDataURL(mimeType),
				filename: downloadName
			});
			return;
		}
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = downloadName;
		a.click();
	};

	if (saveAs === "clipboard" || saveAs === "both") {
		await copyToClipboard();
	}
	if (saveAs === "file" || saveAs === "both") {
		await saveToFile();
	}
}

export default createFeature({
	...metadata,
	buttons: [
		{
			add: async ({ button: { fullscreenPlacement, placement } }) => {
				// Add a click event listener to the screenshot button
				function screenshotButtonClickListener() {
					void (async () => {
						// Get the video element
						const videoElement = document.querySelector<HTMLVideoElement>("video");
						// If video element is not available, return
						if (!videoElement) return;
						try {
							// Take a screenshot
							await takeScreenshot(videoElement);
						} catch (error) {
							console.error("[screenshotButton] Failed to take screenshot:", error);
						}
					})();
				}
				await addFeatureButton({
					buttonName: "screenshotButton",
					fullscreenPlacement,
					listener: screenshotButtonClickListener,
					placement
				});
			},
			name: "screenshotButton"
		}
	]
});
