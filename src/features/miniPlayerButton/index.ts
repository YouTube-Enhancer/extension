import type { ButtonPlacement, Nullable } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import {
	addFeatureButton,
	updateFeatureButtonChecked,
	updateFeatureButtonIconByName,
	updateFeatureButtonTitle
} from "@/src/features/buttonController";
import {
	isMiniPlayerActive,
	setMiniPlayerManual,
	toggleMiniPlayerManual
} from "@/src/features/miniPlayer";
import { getFeatureIcon } from "@/src/icons";

import { metadata } from "./index.metadata";

let currentPlacement: Nullable<ButtonPlacement> = null;
function syncMiniPlayerButtonUI(active: boolean) {
	if (!currentPlacement) return;
	/**
	 * The mini player's state also changes without a click on the button, and its controller announces every change
	 * on the document. The button controller keeps aria-checked, the menu item's checked class and the tracked record
	 * (which a relocated button is rebuilt from) in step, so it is told the new state.
	 */
	updateFeatureButtonChecked("miniPlayerButton", active);
	if (currentPlacement === "feature_menu") return;
	updateFeatureButtonTitle(
		"miniPlayerButton",
		window.i18nextInstance.t(
			(translations) =>
				translations.pages.content.features.miniPlayerButton.button.toggle[active ? "on" : "off"]
		)
	);
	const icon = getFeatureIcon("miniPlayerButton", "below_player");
	if (typeof icon === "object" && icon && "on" in icon && "off" in icon) {
		updateFeatureButtonIconByName("miniPlayerButton", active ? icon.on : icon.off);
	}
}
function yteMiniPlayerStateHandler(e: unknown) {
	const evt = e as CustomEvent<{ active: boolean }>;
	syncMiniPlayerButtonUI(Boolean(evt.detail?.active));
}

export default createFeature({
	...metadata,
	buttons: [
		{
			add: async ({ button: { fullscreenPlacement, placement } }) => {
				currentPlacement = placement;
				const miniPlayerActive = isMiniPlayerActive();
				await addFeatureButton({
					buttonName: "miniPlayerButton",
					fullscreenPlacement,
					initialChecked: miniPlayerActive,
					isToggle: true,
					label:
						placement === "feature_menu"
							? window.i18nextInstance.t(
									(translations) =>
										translations.pages.content.features.miniPlayerButton.button.label
								)
							: window.i18nextInstance.t(
									(translations) =>
										translations.pages.content.features.miniPlayerButton.button.toggle[
											miniPlayerActive ? "on" : "off"
										]
								),
					labelResolver: () => {
						const active = isMiniPlayerActive();
						return placement === "feature_menu"
							? window.i18nextInstance.t(
									(translations) =>
										translations.pages.content.features.miniPlayerButton.button.label
								)
							: window.i18nextInstance.t(
									(translations) =>
										translations.pages.content.features.miniPlayerButton.button.toggle[
											active ? "on" : "off"
										]
								);
					},
					listener: (checked) => {
						if (typeof checked === "boolean") void setMiniPlayerManual(checked);
						else void toggleMiniPlayerManual();
					},
					placement
				});
				document.addEventListener("yte-mini-player-state", yteMiniPlayerStateHandler);
			},
			name: "miniPlayerButton",
			onRemove: () => {
				currentPlacement = null;
				document.removeEventListener("yte-mini-player-state", yteMiniPlayerStateHandler);
			}
		}
	]
});
