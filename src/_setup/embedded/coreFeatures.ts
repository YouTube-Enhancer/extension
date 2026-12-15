import type { AvailableLocales } from "@/src/i18n/constants";
import type { Nullable } from "@/src/types";

import { registry } from "@/src/features/_registry/featureRegistry";
import {
	bindFeatureMenuEventListeners,
	enableFeatureMenu,
	hasFeaturesInMenu,
	refreshAllLabels,
	resolveButtonConfig,
	updateFeatureMenuTitle
} from "@/src/features/buttonController";
import { i18nService } from "@/src/i18n";
import { subscribe } from "@/src/ui/configProvider";
import { isWatchPage } from "@/src/utils/url";

let cleanupListeners: Nullable<() => void> = null;
/** Torn down in destroy so a hot-reload instance cannot stack a second listener. */
let unsubscribeConfig: Nullable<() => void> = null;

export const coreFeatures = {
	destroy() {
		if (cleanupListeners) {
			cleanupListeners();
			cleanupListeners = null;
		}
		if (unsubscribeConfig) {
			unsubscribeConfig();
			unsubscribeConfig = null;
		}
	},

	/**
	 * Rebinds the menu's open/close listeners to a new openType. Reached through the config
	 * store's subscription (see register) rather than a hand-rolled notify at the write site.
	 */
	handleConfigChange(config: { openType: "click" | "hover" }) {
		if (cleanupListeners) {
			cleanupListeners();
			cleanupListeners = null;
		}
		cleanupListeners = bindFeatureMenuEventListeners(config.openType);
		// Menu items lost to a player re-render stay lost until some unrelated config change
		// re-reconciles their feature; the openType switch is when the menu is being touched, so
		// re-verify placement for every enabled feature whose buttons live in the menu.
		reverifyMenuButtonPlacement();
	},

	async handleLanguageChange(language: AvailableLocales) {
		window.i18nextInstance = await i18nService(language);
		refreshAllLabels();
		await registry.notifyLanguageChange();
		const {
			i18nextInstance: { t }
		} = window;
		if (hasFeaturesInMenu()) {
			updateFeatureMenuTitle(t((tr) => tr.pages.content.features.featureMenu.button.label));
		}
	},

	async register() {
		await enableFeatureMenu();
		unsubscribeConfig ??= subscribe((change) => {
			if (change.type !== "core" || change.slice !== "featureMenu") return;
			coreFeatures.handleConfigChange(change.config);
		});
	}
};

/** Re-runs button placement for enabled features with menu-placed buttons, so lost menu items return. */
function reverifyMenuButtonPlacement() {
	if (!isWatchPage()) return;
	for (const feature of registry.getAll()) {
		if (!registry.isFeatureEnabled(feature.id)) continue;
		if (!registry.hasButtons(feature, feature.id)) continue;
		const config = registry.getConfigOr(feature.id, feature.defaults);
		const menuPlaced = feature.buttons.some(
			(button) => resolveButtonConfig(config, feature.id, button.name)?.placement === "feature_menu"
		);
		if (!menuPlaced) continue;
		// Config is unchanged, so the reconcile is placement-only: the enabled state does not move.
		void registry.reconcileFeature(feature.id, config, true);
	}
}
