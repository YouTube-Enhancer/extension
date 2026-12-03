import type { ButtonPlacement } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { addFeatureButton, updateFeatureButtonTitle } from "@/src/features/buttonController";
import { getFeatureIcon } from "@/src/icons";
import { whenReady } from "@/src/utils/dom/readiness";
import { getEndScreenCardsButtonTitle } from "@/src/utils/player/endScreenCardsButton";

import { metadata } from "./index.metadata";
import { toCheckedStateIcons } from "./utils";

export default createFeature({
	...metadata,
	buttons: [
		{
			add: async ({ button: { fullscreenPlacement, placement } }) => {
				// Get the player container element
				const playerContainer = await whenReady("pagePlayer");
				if (!playerContainer) return;
				const videoData = await playerContainer.getVideoData();
				if (videoData.isLive) return;
				const endScreenCardsAreHidden =
					document.querySelector("body.yte-hide-end-screen-cards") !== null;
				// checked === true means the cards are hidden, for every placement.
				const handleButtonClick = (placement: ButtonPlacement, checked?: boolean) => {
					if (checked === undefined) return;
					const cardsAreHidden = checked;
					// The feature menu item keeps its static label; only the player placements are labelled by state.
					if (placement !== "feature_menu") {
						updateFeatureButtonTitle(
							"hideEndScreenCardsButton",
							getEndScreenCardsButtonTitle(cardsAreHidden)
						);
					}
					void (async () => {
						await registry.updateFeatureEnabledState("hideEndScreenCards", cardsAreHidden, {
							enabled: cardsAreHidden
						});
					})();
				};
				const featureIcon = getFeatureIcon("hideEndScreenCardsButton", placement);
				// The feature menu is given a single icon at runtime, even though the icon type is the toggle pair.
				const icon =
					featureIcon instanceof SVGSVGElement ? featureIcon : toCheckedStateIcons(featureIcon);
				await addFeatureButton({
					buttonName: "hideEndScreenCardsButton",
					fullscreenPlacement,
					icon,
					initialChecked: endScreenCardsAreHidden,
					isToggle: true,
					label:
						placement === "feature_menu"
							? window.i18nextInstance.t(
									(translations) =>
										translations.pages.content.features.hideEndScreenCardsButton.button.label
								)
							: getEndScreenCardsButtonTitle(endScreenCardsAreHidden),
					labelResolver: () => {
						const hidden = document.querySelector("body.yte-hide-end-screen-cards") !== null;
						return placement === "feature_menu"
							? window.i18nextInstance.t(
									(translations) =>
										translations.pages.content.features.hideEndScreenCardsButton.button.label
								)
							: getEndScreenCardsButtonTitle(hidden);
					},
					listener: (checked) => handleButtonClick(placement, checked),
					placement
				});
			},
			name: "hideEndScreenCardsButton"
		}
	]
});
