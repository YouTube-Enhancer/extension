import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { getFeatureButton, getFeatureButtonId } from "@/src/features/buttonController";
// Documented exceptions (AGENTS "never import one feature's internals"): the sibling speed-button
// feature's tooltip refresh, exactly as scrollWheelController and playerSpeed import it - a wheel
// change has to leave the button labels advertising the speed it just set. The config behind them
// is a normal store read.
import { updatePlaybackSpeedButtonTooltips } from "@/src/features/playbackSpeedButtons";
import { metadata as playbackSpeedButtonsMetadata } from "@/src/features/playbackSpeedButtons/index.metadata";
import { setPlayerSpeed } from "@/src/features/playerSpeed";
// Reset rule shared with #661: the configured playerSpeed speed while that feature enforces it.
import { metadata as playerSpeedMetadata } from "@/src/features/playerSpeed/index.metadata";
// Documented exception: the shared wheel stepper. scrollWheelController is the infrastructure
// behind the scroll-wheel features, not a registered feature (no metadata, no registry entry),
// and reusing its stepper is what makes one notch mean exactly one step here the same way it
// does in the modifier+wheel path.
import { createWheelStepper } from "@/src/features/scrollWheelController/stepper";
import { youtubePlayerMaxSpeed, youtubePlayerMinSpeed } from "@/src/types";
import { getConfigOr } from "@/src/ui/configProvider";
import { whenReady } from "@/src/utils/dom/readiness";
import { clamp, round } from "@/src/utils/math";
import { getOSDConfig, showOSD } from "@/src/utils/osd";

import { metadata } from "./index.metadata";

/**
 * The playbackSpeedButtons controls this feature attaches its wheel gesture to, found at event
 * time. The reset button (#661) is declared between the +/- pair and belongs to the family, so
 * the wheel adjusts it exactly like its siblings - only its click stays #661's own reset action.
 */
const speedButtonNames = [
	"decreasePlaybackSpeedButton",
	"resetPlaybackSpeedButton",
	"increasePlaybackSpeedButton"
] as const;
/**
 * Issue #661's reset button, looked up by element id when a click lands. This feature still
 * neither declares it nor depends on it: with its toggle off the lookup misses and the handler
 * is a no-op, and the reset it performs is the shared target rule (playerSpeed.speed or 1x).
 */
const resetButtonId = "yte-feature-resetPlaybackSpeedButton-button";
/** Steps the stepper reported but the player has not been told about yet, plus the in-flight guard. */
const queue = { applying: false, pendingSteps: 0 };
/**
 * Run generation for the queue drain (the maximizePlayer `layoutEpoch` pattern): bumped on every
 * disable and re-enable, captured when a drain starts and re-checked after each await. An await
 * cannot be retracted by `stepper.cancel()`, so this comparison is the only thing that keeps a
 * drain which outlived its enable from committing anything further.
 */
let queueGeneration = 0;
/**
 * Wheel input over a speed button becomes discrete steps here. Created at module load so the
 * gesture keeps its rate limiting across config changes; `cancel` on disable drops the trailing
 * flush so it can never fire into a disabled feature.
 */
const stepper = createWheelStepper((steps) => queueSteps(steps));

async function applySpeedDelta(steps: number) {
	const video = document.querySelector<HTMLVideoElement>("video");
	if (!video) return;
	const { step } = getConfigOr("scrollWheelSpeedButtonControl", metadata.defaults);
	const newSpeed = round(
		clamp(video.playbackRate + steps * step, youtubePlayerMinSpeed, youtubePlayerMaxSpeed),
		2
	);
	await commitSpeed(newSpeed);
}

/** Applies `newSpeed` when it differs from the current rate: player write, tooltips, OSD. */
async function commitSpeed(newSpeed: number) {
	const video = document.querySelector<HTMLVideoElement>("video");
	if (!video) return;
	if (newSpeed === video.playbackRate) return;
	const playerContainer = await whenReady("pagePlayer");
	if (!playerContainer) return;
	await setPlayerSpeed(newSpeed);
	const { speed: speedPerClick } = getConfigOr(
		"playbackSpeedButtons",
		playbackSpeedButtonsMetadata.defaults
	);
	updatePlaybackSpeedButtonTooltips(newSpeed, speedPerClick);
	const onScreenDisplay = getOSDConfig();
	if (onScreenDisplay) {
		showOSD(
			onScreenDisplay,
			playerContainer,
			{ max: youtubePlayerMaxSpeed, type: "speed", value: newSpeed },
			"text"
		);
	}
}

/**
 * Click-to-reset from #599's design, wired to #661's dedicated reset button only: the +/- buttons'
 * own click actions (increase/decrease) must keep working, so their clicks are never intercepted.
 * Observed, not claimed - when #661 ships its own click handler both run, and the shared reset
 * rule below makes them write the same target.
 */
function onClick(event: MouseEvent) {
	const resetButton = document.getElementById(resetButtonId);
	if (!resetButton || !pointerOnElement(event, resetButton)) return;
	void resetPlaybackSpeed();
}

/**
 * The issue's design (#599): wheel over a speed button adjusts the speed by the configured step,
 * scroll up increases, scroll down decreases. The dedicated button isolates the gesture: the
 * capture listener sits on `window`, so it claims the event before the document-level scroll wheel
 * controller and before YouTube see it, and `stopPropagation` keeps the page from scrolling while
 * the pointer is over the button. Wheel events elsewhere are left alone entirely.
 */
function onWheel(event: WheelEvent) {
	if (!wheelSpeedButton(event)) return;
	event.preventDefault();
	event.stopPropagation();
	stepper.feed(event);
}

/**
 * Whether the event's pointer rests on `element`: either its target sits inside the element, or -
 * for wheel and click events whose target a transient overlay stole - the pointer coordinates
 * land inside the element's visible rect. YouTube stacks things over the controls while the
 * pointer rests on a button (its own `.ytp-volume-area` span, suggested-action touch shapes, the
 * button's tooltip), and a target-only check silently dropped those gestures, letting the page
 * scroll under a button the user was wheeling on. A hidden element never claims: `visibility`
 * keeps the layout box, and a zero-size rect cannot contain any point.
 */
function pointerOnElement(event: MouseEvent | WheelEvent, element: HTMLElement): boolean {
	const { clientX, clientY, target } = event;
	if (target instanceof Node && element.contains(target)) return true;
	if (getComputedStyle(element).visibility !== "visible") return false;
	const rect = element.getBoundingClientRect();
	return (
		clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom
	);
}

/**
 * Merges steps that arrive while an apply is in flight into the next apply instead of queueing
 * one player call each, mirroring the scroll wheel controller's queue.
 */
function queueSteps(wheelSteps: number) {
	// The stepper reports wheel-down as positive; scrolling down decreases the speed.
	queue.pendingSteps -= wheelSteps;
	if (queue.applying) return;
	queue.applying = true;
	void (async () => {
		// Captured before the while: the drain commits only while its generation is current.
		const gen = queueGeneration;
		try {
			while (queue.pendingSteps !== 0) {
				const { pendingSteps: steps } = queue;
				queue.pendingSteps = 0;
				await applySpeedDelta(steps);
				// Teardown or a re-enable landed while this apply was in flight: the rest of the
				// drain belongs to a disabled (or newer) feature state and must not commit.
				if (gen !== queueGeneration) return;
			}
		} catch (error) {
			queue.pendingSteps = 0;
			console.error("[scrollWheelSpeedButtonControl] Failed to set player speed:", error);
		} finally {
			queue.applying = false;
		}
	})();
}

async function resetPlaybackSpeed() {
	await commitSpeed(resetTargetSpeed());
}

/** The reset target shared with #661: the configured playerSpeed speed while it enforces it, else 1x. */
function resetTargetSpeed(): number {
	const { enabled, speed } = getConfigOr("playerSpeed", playerSpeedMetadata.defaults);
	return enabled ? speed : 1;
}

/**
 * The speed button the wheel gesture belongs to, resolved through the button controller, so
 * placement (player controls, below player) and element replacement on navigation are all
 * handled. In the feature menu the name resolves to the menu item, which is deliberately
 * excluded - stealing the wheel there would break the menu's own scrolling.
 */
function wheelSpeedButton(event: WheelEvent): boolean {
	return speedButtonNames.some((name) => {
		const button = getFeatureButton(name);
		return button?.id === getFeatureButtonId(name) && pointerOnElement(event, button);
	});
}

export default createFeature({
	...metadata,
	onDisable: () => {
		// Drop the trailing flush and anything queued, and bump the generation: the cancel and the
		// zero retract queued work, but a batch already awaiting applySpeedDelta cannot be
		// retracted by them - the generation check after that await is what closes the in-flight
		// window, keeping the drain from committing anything further into a disabled feature.
		queueGeneration += 1;
		stepper.cancel();
		queue.pendingSteps = 0;
	},
	onEnable: () => {
		// Fresh generation for this enable: a drain left over from the previous enable must never
		// commit into this one's state.
		queueGeneration += 1;
		// Window capture runs before the document-level scroll wheel controller, so a wheel over a
		// speed button is claimed even when the modifier+wheel controls are enabled. eventManager
		// dedupes the (callback, target, eventName) tuple, so a repeated enable re-attaches nothing.
		eventManager.addEventListener(window, "wheel", onWheel, metadata.id, {
			capture: true,
			passive: false
		});
		eventManager.addEventListener(window, "click", onClick, metadata.id, { capture: true });
		registry.on(metadata.id, "events", () => eventManager.removeEventListeners(metadata.id));
	}
});
