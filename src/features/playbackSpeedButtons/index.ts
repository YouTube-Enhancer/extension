import type { ButtonPlacement, FullscreenPlacement } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { createFeature } from "@/src/features/_registry/createFeature";
import {
	addFeatureButton,
	checkIfFeatureButtonExists,
	getFeatureButton,
	removeFeatureButton
} from "@/src/features/buttonController";
import { setPlayerSpeed } from "@/src/features/playerSpeed";
// Documented exception (AGENTS "never import one feature's internals"): the reset button's target
// speed reads the sibling's defaults for getConfigOr - same shape as playerSpeed's mirror-image
// import of this feature's metadata (see playerSpeed/index.ts).
import { metadata as playerSpeedMetadata } from "@/src/features/playerSpeed/index.metadata";
import { getConfigOr } from "@/src/ui/configProvider";
import { whenReady } from "@/src/utils/dom/readiness";
import { createTooltip } from "@/src/utils/dom/tooltip";
import { getOSDConfig, showOSD } from "@/src/utils/osd";
import { calculateAdjustedSpeed, getMinSpeed } from "@/src/utils/speed";

import { metadata } from "./index.metadata";

let currentPlaybackSpeed = 1;
const maxSpeed = 16;
const { defaults: playerSpeedDefaults } = playerSpeedMetadata;
export function updatePlaybackSpeedButtonTooltips(
	currentPlaybackSpeed: number,
	playbackSpeedPerClick: number
) {
	if (
		!isFinite(currentPlaybackSpeed) ||
		!isFinite(playbackSpeedPerClick) ||
		playbackSpeedPerClick <= 0
	)
		return;
	const videoElement = document.querySelector<HTMLVideoElement>("video");
	if (!videoElement) return;
	const buttons = [
		{ buttonName: "increasePlaybackSpeedButton" as const, direction: "increase" as const },
		{ buttonName: "decreasePlaybackSpeedButton" as const, direction: "decrease" as const }
	];
	const resetButton = getFeatureButton("resetPlaybackSpeedButton");
	if (buttons.every(({ buttonName }) => !getFeatureButton(buttonName)) && !resetButton) return;
	const {
		button: { placement }
	} = getConfigOr("playbackSpeedButtons", metadata.defaults);
	const minSpeed = getMinSpeed(playbackSpeedPerClick);
	for (const { buttonName, direction } of buttons) {
		// Resolved after the options request: a relocation or navigation that ran meanwhile has replaced the button.
		const button = getFeatureButton(buttonName);
		if (!button) continue;
		const speed = calculateAdjustedSpeed(currentPlaybackSpeed, playbackSpeedPerClick, direction);
		const { update } = createTooltip({
			direction: placement === "below_player" ? "down" : "up",
			element: button,
			featureName: "playbackSpeedButtons",
			id: `yte-feature-${buttonName}-tooltip`
		});
		button.dataset.title = getPlaybackButtonTitle(
			buttonName,
			currentPlaybackSpeed,
			minSpeed,
			speed
		);
		update();
	}
	// The reset title names its target rather than a step, so it is not part of the step loop above.
	// Refreshing it here is what keeps the tooltip honest after the playerSpeed config changes.
	if (resetButton) {
		const { update } = createTooltip({
			direction: placement === "below_player" ? "down" : "up",
			element: resetButton,
			featureName: "playbackSpeedButtons",
			id: "yte-feature-resetPlaybackSpeedButton-tooltip"
		});
		resetButton.dataset.title = getResetSpeedTitle();
		update();
	}
}
async function addPlaybackSpeedButton(
	buttonName: "decreasePlaybackSpeedButton" | "increasePlaybackSpeedButton",
	placement: ButtonPlacement,
	speed: number,
	direction: "decrease" | "increase",
	fullscreenPlacement: FullscreenPlacement
) {
	const videoElement = document.querySelector<HTMLVideoElement>("video");
	if (!videoElement) return;
	const minSpeed = getMinSpeed(speed);
	({ playbackRate: currentPlaybackSpeed } = videoElement);
	const playerContainer = await whenReady("pagePlayer");
	if (!playerContainer) return;
	const playerVideoData = await playerContainer.getVideoData();
	if (playerVideoData.isLive && checkIfFeatureButtonExists(buttonName, placement)) {
		removeFeatureButton(buttonName, placement);
		eventManager.removeEventListeners("playbackSpeedButtons");
	}
	if (playerVideoData.isLive) return;
	await addFeatureButton({
		buttonName,
		fullscreenPlacement,
		label: getPlaybackButtonTitle(
			buttonName,
			currentPlaybackSpeed,
			minSpeed,
			calculateAdjustedSpeed(currentPlaybackSpeed, speed, direction)
		),
		labelResolver: () => {
			const video = document.querySelector<HTMLVideoElement>("video");
			const curSpeed = video?.playbackRate ?? 1;
			const min = getMinSpeed(speed);
			return getPlaybackButtonTitle(
				buttonName,
				curSpeed,
				min,
				calculateAdjustedSpeed(curSpeed, speed, direction)
			);
		},
		listener: playbackSpeedButtonClickListener(speed, direction),
		placement
	});
}
async function addResetPlaybackSpeedButton(
	placement: ButtonPlacement,
	fullscreenPlacement: FullscreenPlacement
) {
	const videoElement = document.querySelector<HTMLVideoElement>("video");
	if (!videoElement) return;
	({ playbackRate: currentPlaybackSpeed } = videoElement);
	const playerContainer = await whenReady("pagePlayer");
	if (!playerContainer) return;
	const playerVideoData = await playerContainer.getVideoData();
	if (playerVideoData.isLive && checkIfFeatureButtonExists("resetPlaybackSpeedButton", placement)) {
		removeFeatureButton("resetPlaybackSpeedButton", placement);
		eventManager.removeEventListeners("playbackSpeedButtons");
	}
	if (playerVideoData.isLive) return;
	await addFeatureButton({
		buttonName: "resetPlaybackSpeedButton",
		fullscreenPlacement,
		label: getResetSpeedTitle(),
		labelResolver: getResetSpeedTitle,
		listener: resetSpeedButtonClickListener(),
		placement
	});
}
function getPlaybackButtonTitle(
	buttonName: "decreasePlaybackSpeedButton" | "increasePlaybackSpeedButton",
	currentPlaybackSpeed: number,
	minSpeed: number,
	speed: number
) {
	return window.i18nextInstance.t(
		(translations) =>
			currentPlaybackSpeed == maxSpeed && buttonName == "increasePlaybackSpeedButton"
				? translations.pages.content.features.playbackSpeedButtons.extras.increaseLimit
				: currentPlaybackSpeed == minSpeed && buttonName == "decreasePlaybackSpeedButton"
					? translations.pages.content.features.playbackSpeedButtons.extras.decreaseLimit
					: translations.pages.content.features.playbackSpeedButtons.buttons[buttonName].label,
		{
			SPEED: speed
		}
	);
}

function getPlaybackSpeedPerClick(): number {
	return getConfigOr("playbackSpeedButtons", metadata.defaults).speed;
}

/**
 * Where the reset button sends the player (#661): the Player speed configured under the playerSpeed
 * feature while that feature is on, 1x otherwise (its shipped default, so "back to 1" holds until a
 * speed is configured). Read at click time so a settings change is honoured without a re-add.
 */
function getResetSpeedTarget(): number {
	const { enabled, speed } = getConfigOr("playerSpeed", playerSpeedDefaults);
	return enabled ? speed : 1;
}

function getResetSpeedTitle(): string {
	return window.i18nextInstance.t(
		(translations) =>
			translations.pages.content.features.playbackSpeedButtons.buttons.resetPlaybackSpeedButton
				.label,
		{ SPEED: getResetSpeedTarget() }
	);
}

function playbackSpeedButtonClickListener(
	playbackSpeedPerClick: number,
	direction: "decrease" | "increase"
): () => void {
	return () => {
		void (async () => {
			const videoElement = document.querySelector<HTMLVideoElement>("video");
			if (!videoElement) return;
			try {
				({ playbackRate: currentPlaybackSpeed } = videoElement);
				const newSpeed = calculateAdjustedSpeed(
					currentPlaybackSpeed,
					playbackSpeedPerClick,
					direction
				);
				if (newSpeed === currentPlaybackSpeed) return;
				const playerContainer = await whenReady("pagePlayer");
				if (!playerContainer) return;
				const onScreenDisplay = getOSDConfig();
				if (onScreenDisplay) {
					showOSD(
						onScreenDisplay,
						playerContainer,
						{ max: maxSpeed, type: "speed", value: newSpeed },
						"text"
					);
				}
				await setPlayerSpeed(newSpeed);
				updatePlaybackSpeedButtonTooltips(newSpeed, playbackSpeedPerClick);
			} catch (error) {
				console.error("[playbackSpeedButtons] Failed to set player speed:", error);
			}
		})();
	};
}

function resetSpeedButtonClickListener(): () => void {
	return () => {
		void (async () => {
			const videoElement = document.querySelector<HTMLVideoElement>("video");
			if (!videoElement) return;
			try {
				({ playbackRate: currentPlaybackSpeed } = videoElement);
				const targetSpeed = getResetSpeedTarget();
				// Already there: a no-op, like a step that would not change the rate.
				if (currentPlaybackSpeed === targetSpeed) return;
				const playerContainer = await whenReady("pagePlayer");
				if (!playerContainer) return;
				const onScreenDisplay = getOSDConfig();
				if (onScreenDisplay) {
					showOSD(
						onScreenDisplay,
						playerContainer,
						{ max: maxSpeed, type: "speed", value: targetSpeed },
						"text"
					);
				}
				await setPlayerSpeed(targetSpeed);
				updatePlaybackSpeedButtonTooltips(targetSpeed, getPlaybackSpeedPerClick());
			} catch (error) {
				console.error("[playbackSpeedButtons] Failed to reset player speed:", error);
			}
		})();
	};
}

export default createFeature({
	...metadata,
	buttons: [
		{
			add: async ({ button: { fullscreenPlacement, placement }, speed }) => {
				await addPlaybackSpeedButton(
					"decreasePlaybackSpeedButton",
					placement,
					speed,
					"decrease",
					fullscreenPlacement
				);
			},
			name: "decreasePlaybackSpeedButton"
		},
		{
			add: async ({ button: { fullscreenPlacement, placement } }) => {
				await addResetPlaybackSpeedButton(placement, fullscreenPlacement);
			},
			name: "resetPlaybackSpeedButton",
			// The reset toggle's own switch: the shared `button` slice gates the whole feature, so
			// this is what keeps the reset button independently hideable (issue #661).
			shouldRender: ({ resetButton }) => resetButton.enabled
		},
		{
			add: async ({ button: { fullscreenPlacement, placement }, speed }) => {
				await addPlaybackSpeedButton(
					"increasePlaybackSpeedButton",
					placement,
					speed,
					"increase",
					fullscreenPlacement
				);
			},
			name: "increasePlaybackSpeedButton"
		}
	],
	onConfigChange: async (config) => {
		// Toggle-off removal is placement's job now: playbackSpeedButtons declares
		// shouldRenderGateKind "config", so the placement pass maps the reset-toggle flip to a
		// terminal removed outcome itself. (The feature-side removal this replaced short-circuited
		// through the unchanged fast path, and after the gate-kind fix it would have reported
		// deferred instead, keeping a 3s recheck alive until the next config change.)
		const playerContainer = await whenReady("pagePlayer");
		if (!playerContainer) return;
		const video = playerContainer.querySelector<HTMLVideoElement>("video.html5-main-video");
		if (!video) return;
		const { playbackRate: speed } = video;
		updatePlaybackSpeedButtonTooltips(speed, config.speed);
	}
});
