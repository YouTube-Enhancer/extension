import type { ToggleIcon } from "@/src/icons";
import type { ButtonPlacement, configuration } from "@/src/types";

import { createConfigToggleFeature } from "@/src/features/_registry/createConfigToggleFeature";
import { featureConfigManager } from "@/src/features/_registry/featureConfigManager";
import { metadataRegistry } from "@/src/features/_registry/featureMetadataRegistry";
import {
	updateFeatureButtonChecked,
	updateFeatureButtonIconByName,
	updateFeatureButtonTitle
} from "@/src/features/buttonController";
import { getFeatureIcon } from "@/src/icons";
import { modifyElementClassList } from "@/src/utils/dom/classList";
import {
	getEndScreenCardsButtonIcon,
	getEndScreenCardsButtonTitle
} from "@/src/utils/player/endScreenCardsButton";

import "./index.css";
import { metadata } from "./index.metadata";

/**
 * Applying the config is the body class plus the button's mirror of `enabled`; `null` tears the
 * class down and leaves the button alone (it was already synced by the config change that
 * preceded the disable, and on a page-gate leave the button leaves with the feature).
 */
export default createConfigToggleFeature(metadata, (config) => {
	const enabled = config?.enabled ?? false;
	modifyElementClassList(enabled ? "add" : "remove", {
		className: "yte-hide-end-screen-cards",
		element: document.body
	});
	if (!config) return;
	const {
		button: { placement }
	} = featureConfigManager.getLastOr(
		"hideEndScreenCardsButton",
		metadataRegistry.get("hideEndScreenCardsButton")
			?.defaults as configuration["hideEndScreenCardsButton"]
	);
	const hideEndScreenCardsIcon = getFeatureIcon("hideEndScreenCardsButton", "below_player");
	if (hideEndScreenCardsIcon instanceof SVGSVGElement) return;
	// The button convention is aria-checked === true means the cards are hidden, which is exactly the feature's enabled state.
	updateHideEndScreenCardsButtonState(placement, hideEndScreenCardsIcon, config.enabled);
});

const updateHideEndScreenCardsButtonState = (
	hideEndScreenCardsPlacement: ButtonPlacement,
	icons: ToggleIcon,
	cardsAreHidden: boolean
) => {
	/**
	 * The controller keeps aria-checked, the menu item's checked class and the tracked record (which a relocated
	 * button is rebuilt from) in step, so an external toggle goes through it instead of writing the attribute itself.
	 */
	updateFeatureButtonChecked("hideEndScreenCardsButton", cardsAreHidden);
	if (hideEndScreenCardsPlacement === "feature_menu") return;
	const icon = getEndScreenCardsButtonIcon(icons, cardsAreHidden);
	if (icon instanceof SVGSVGElement)
		updateFeatureButtonIconByName("hideEndScreenCardsButton", icon);
	updateFeatureButtonTitle(
		"hideEndScreenCardsButton",
		getEndScreenCardsButtonTitle(cardsAreHidden)
	);
};
