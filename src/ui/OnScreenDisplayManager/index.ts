import type { Nullable, YouTubePlayerDiv } from "@/src/types";
import type { DisplayOptions, Value, ValueType } from "@/src/ui/OnScreenDisplayManager/types";

import { browserColorLog } from "@/src/utils/logging";
import { clamp, round } from "@/src/utils/math";
import { calculateCanvasPosition } from "@/src/utils/style";
import { isShortsPage } from "@/src/utils/url";

export const ensurePlayerContainerExists = (
	playerContainer: Nullable<YouTubePlayerDiv>
): playerContainer is YouTubePlayerDiv => {
	if (!playerContainer) {
		throw new Error("Player container not found");
	}
	return true;
};

export default class OnScreenDisplayManager<V extends ValueType> {
	// Canvas element for the display.
	protected canvas: HTMLCanvasElement;

	// Context for the canvas element.
	protected context: Nullable<CanvasRenderingContext2D> = null;

	// Default font size for the display.
	private readonly defaultFontSize = 48;

	// Current font size for the display.
	private fontSize: number = this.defaultFontSize;

	// Current value for the display.
	private value?: Value<V>;
	constructor(
		// Options for the display.
		protected options: DisplayOptions,
		// ID for the display.
		private displayId: string,
		// Value for the display.
		value: Value<V>
	) {
		// Initialize instance variables.
		this.options = options;
		this.value = value;

		// Create the canvas element.
		this.canvas = this.createCanvas();

		// Setup the canvas element.
		this.setupCanvas();

		// Get the context for the canvas element.
		this.context = this.getContext();

		// Draw on the canvas element.
		this.drawCanvas();

		// Append the canvas element to the parent element.
		this.appendCanvas();
	}

	private appendCanvas() {
		if (!ensurePlayerContainerExists(this.options.playerContainer)) return;

		// Check if an existing canvas is present.
		const existingCanvas = this.getExistingCanvas();

		// If no existing canvas, append the canvas to the parent.
		if (!existingCanvas) {
			this.appendToParent();
		} else {
			// If existing canvas, update it.
			this.updateExistingCanvas(existingCanvas);
		}

		// Schedule removal of the canvas after a certain time.
		this.scheduleRemoval();
	}

	private appendToParent() {
		if (!ensurePlayerContainerExists(this.options.playerContainer)) return;
		this.options.playerContainer.parentElement?.parentElement?.appendChild(this.canvas);
	}

	private clearCanvas(): void {
		if (!this.context) return;
		this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
	}

	private createCanvas(): HTMLCanvasElement {
		/**
		 * Always build a fresh element. Reusing the canvas a previous display left behind would keep its position
		 * offsets, such as a top-left `left`/`top` on a bottom-right display, and let the previous display's removal
		 * timer cut this one short.
		 */
		const { displayId } = this;
		const canvas = document.createElement("canvas");
		canvas.id = displayId;
		Object.assign(canvas.style, {
			pointerEvents: "none",
			position: "absolute",
			zIndex: "2021"
		});
		return canvas;
	}

	private drawCanvas(): void {
		if (!this.context) return;
		if (!this.value) return;

		const {
			options: { displayColor, displayOpacity, displayType },
			value: { max, value }
		} = this;

		switch (displayType) {
			case "circle": {
				// Draw a circle shape on the canvas.
				const lineWidth = 5;
				const radius = 75 / 2 - lineWidth;
				const circleWidth = radius * 2 + lineWidth * 2;
				this.canvas.width = circleWidth + 20;
				this.canvas.height = circleWidth + 20;
				this.clearCanvas();
				const centerX = this.canvas.width / 2;
				const centerY = this.canvas.height / 2;
				const startAngle = Math.PI + Math.PI * round(value / max, 2);
				const endAngle = Math.PI - Math.PI * round(value / max, 2);
				// Add a shadow effect around the circle.
				this.context.shadowColor = "black";
				this.context.shadowBlur = 10;
				this.context.shadowOffsetX = 0;
				this.context.shadowOffsetY = 0;
				this.context.strokeStyle = displayColor;
				this.context.lineWidth = lineWidth;
				this.context.lineCap = "butt";
				this.context.beginPath();
				this.context.arc(centerX, centerY, radius, startAngle, endAngle, true);
				this.context.stroke();
				break;
			}
			case "line": {
				// Draw a line on the canvas.
				const lineWidth = Math.round(round(value / max, 2) * max);
				const lineHeight = 5;
				this.canvas.width = lineWidth + 25;
				this.canvas.height = lineHeight + 25;
				this.context.globalAlpha = displayOpacity / 100;
				this.context.fillStyle = displayColor;
				const lineX = (this.canvas.width - lineWidth) / 2;
				const lineY = (this.canvas.height - lineHeight) / 2;
				this.clearCanvas();
				// Add a shadow effect around the line.
				this.context.shadowColor = "black";
				this.context.shadowBlur = 10;
				this.context.shadowOffsetX = 0;
				this.context.shadowOffsetY = 0;
				this.context.fillRect(lineX, lineY, lineWidth, lineHeight);
				break;
			}
			case "no_display":
				// Do nothing for no_display type.
				break;
			case "text":
				this.drawText();
				break;
			default:
				// Unvalidated stored config can carry a non-enum displayType: render as text (the safe
				// fallback) so something still shows, then log and degrade instead of tearing down.
				this.drawText();
				this.handleError("Invalid display type");
				break;
		}
	}

	// Draw the text display on the canvas; shared by the "text" case and the unknown-type fallback.
	private drawText(): void {
		if (!this.context) return;
		if (!this.value) return;

		const {
			fontSize,
			options: { displayColor, displayOpacity },
			value: { type, value }
		} = this;
		// Draw text on the canvas.
		let text: string = "";
		switch (type) {
			case "seek": {
				text = `${value > 0 ? "+" : ""}${value}s`;
				break;
			}
			case "speed": {
				text = `${value.toFixed(2)}x`;
				break;
			}
			case "volume": {
				text = `${value}%`;
				break;
			}
			case "volume_boost_db": {
				text = `${value}dB`;
			}
		}
		this.setFont();
		const { width } = this.context.measureText(text);
		this.canvas.width = width + 15;
		this.canvas.height = fontSize + 15;
		this.clearCanvas();
		// Add a shadow effect around the text.
		this.context.shadowColor = "black";
		this.context.shadowBlur = 10;
		this.context.shadowOffsetX = 0;
		this.context.shadowOffsetY = 0;
		this.context.globalAlpha = displayOpacity / 100;
		this.context.fillStyle = displayColor;
		this.setFont();
		this.context.fillText(text, this.canvas.width / 2, this.canvas.height / 2);
	}

	private getContext(): Nullable<CanvasRenderingContext2D> {
		const context = this.canvas.getContext("2d");
		if (!context) {
			this.handleError("Canvas context not found");
		}
		return context;
	}

	private getExistingCanvas(): Nullable<HTMLCanvasElement> {
		if (!ensurePlayerContainerExists(this.options.playerContainer)) return null;
		return (
			this.options.playerContainer.parentElement?.parentElement?.querySelector(
				`canvas#${this.displayId}`
			) ?? null
		);
	}

	private handleError(message: string) {
		// Log and degrade — never throw out of the constructor into the calling feature's handler.
		browserColorLog(message, "FgRed");
		// Best-effort teardown: both call sites run before appendCanvas has attached the canvas, so an
		// immediate remove() would be a no-op; scheduling removal applies whenever it ends up attached.
		this.scheduleRemoval();
	}

	private scheduleRemoval() {
		setTimeout(() => {
			this.canvas.remove();
		}, this.options.displayHideTime);
	}

	private setFont() {
		if (!this.context) return;
		this.context.font = `${this.fontSize}px Arial`;
		this.context.textAlign = "center";
		this.context.textBaseline = "middle";
	}

	// method to set up the canvas based on options.
	private setupCanvas(): void {
		if (!ensurePlayerContainerExists(this.options.playerContainer)) return;
		const {
			options: {
				playerContainer: { clientHeight: height, clientWidth: width }
			}
		} = this;
		// Adjust displayPadding if it exceeds max width or height.
		if (this.options.displayPadding > Math.max(width, height)) {
			this.options.displayPadding = clamp(this.options.displayPadding, 0, Math.max(width, height));
			browserColorLog(`Clamped display padding to ${this.options.displayPadding}`, "FgRed");
		}
		// Calculate font size based on canvas dimensions.
		this.fontSize = clamp(Math.min(width, height) / 10, 48, 72);
		/**
		 * Find elements for positioning the canvas. On shorts the reel that holds the player is the active one; its
		 * sequence item is the anchor that survives YouTube's renderer tag A/B (the player's renderer is tagged
		 * ytd-reel-video-renderer-cow now), and the older tags stay as fallbacks. The layout serves no persistent top
		 * control bar at rest - the html5 chrome that hosts the controls is hidden until the player is touched and
		 * .player-controls is absent - so paddingTop stays 0 and the top-control hops below only matter for layouts
		 * still serving the old bar. The metapanel carries the title block over the bottom of the video whenever the
		 * window is too short to place the block beside the video, and the display has to clear it.
		 */
		const activeReel = isShortsPage()
			? (document.querySelector("#shorts-player")?.closest(".reel-video-in-sequence-new") ??
				document
					.querySelector("#shorts-player")
					?.closest("ytd-reel-video-renderer, ytd-reel-video-renderer-cow") ??
				null)
			: null;
		const bottomElement: Nullable<HTMLDivElement> =
			activeReel?.querySelector<HTMLDivElement>(
				".ytReelPlayerOverlayViewModelMetadataContainerMetapanel"
			) ??
			document.querySelector<HTMLDivElement>(
				"ytd-reel-video-renderer[is-active] ytd-reel-player-overlay-renderer div.ytd-reel-player-overlay-renderer div#overlay"
			) ??
			document.querySelector<HTMLDivElement>(".ytp-chrome-bottom");
		const shortsTopControls =
			activeReel?.querySelector<HTMLDivElement>(".player-controls") ??
			document.querySelector<HTMLDivElement>(".player-controls > ytd-shorts-player-controls");
		let paddingTop = 0;
		if (isShortsPage() && shortsTopControls) {
			const shortsTopStyle = getComputedStyle(shortsTopControls);
			paddingTop =
				shortsTopControls.offsetHeight +
				parseInt(shortsTopStyle.marginTop, 10) +
				parseInt(shortsTopStyle.marginBottom, 10);
		}
		let paddingBottom = 0;
		if (bottomElement) {
			const bottomStyle = getComputedStyle(bottomElement);
			const bottomVisualHeight =
				bottomElement.offsetHeight -
				(parseInt(bottomStyle.marginTop, 10) +
					parseInt(bottomStyle.marginBottom, 10) +
					parseInt(bottomStyle.paddingTop, 10) +
					parseInt(bottomStyle.paddingBottom, 10)) +
				10;
			const bottomRect = bottomElement.getBoundingClientRect();
			const playerRect = this.options.playerContainer.getBoundingClientRect();
			const horizontallyOverlaps =
				bottomRect.right > playerRect.left && bottomRect.left < playerRect.right;
			// Beside the video, the shorts title block takes nothing from the display's room.
			paddingBottom = isShortsPage()
				? horizontallyOverlaps
					? bottomVisualHeight
					: 0
				: Math.round(bottomRect.bottom - bottomRect.top);
		}
		// Position the canvas based on options.
		Object.assign(this.canvas.style, {
			...calculateCanvasPosition(
				this.options.displayPosition,
				this.options.displayPadding,
				paddingTop,
				paddingBottom
			)
		});
	}

	// method to update an existing canvas.
	private updateExistingCanvas(existingCanvas: HTMLCanvasElement) {
		existingCanvas.replaceWith(this.canvas);
	}
}
