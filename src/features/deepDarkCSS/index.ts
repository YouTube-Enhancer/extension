import { deepDarkPresets } from "@/src/deepDarkPresets";
import { createFeature } from "@/src/features/_registry/createFeature";
import { updateButtonsIconColor } from "@/src/features/buttonController";
import { getConfigOr, setDeepDarkCSSConfig } from "@/src/ui/configProvider";
import { buttonColorCache } from "@/src/utils/deep-dark-theme";
import { clearDeepDarkData, setDeepDarkData } from "@/src/utils/deep-dark-theme/dom";

import { metadata } from "./index.metadata";
import { deepDarkCSSExists, getDeepDarkCustomThemeStyle } from "./theme";
import { removeDeepDarkCSS, updateDeepDarkCSS } from "./utils";

export default createFeature({
	...metadata,
	onConfigChange: ({ colors, preset }) => {
		setDeepDarkCSSConfig({ colors, enabled: true, preset });
		if (deepDarkCSSExists()) {
			updateDeepDarkCSS(
				preset === "Custom" ? getDeepDarkCustomThemeStyle(colors) : deepDarkPresets[preset]
			);
		}
		setDeepDarkData(preset, colors);
		buttonColorCache.clear();
		updateButtonsIconColor();
	},
	onDisable: () => {
		const config = getConfigOr("deepDarkCSS", metadata.defaults);
		setDeepDarkCSSConfig({ ...config, enabled: false });
		removeDeepDarkCSS();
		clearDeepDarkData();
		buttonColorCache.clear();
		updateButtonsIconColor();
	},
	onEnable: ({ colors, preset }) => {
		setDeepDarkCSSConfig({ colors, enabled: true, preset });
		updateDeepDarkCSS(
			preset === "Custom" ? getDeepDarkCustomThemeStyle(colors) : deepDarkPresets[preset]
		);
		setDeepDarkData(preset, colors);
		buttonColorCache.clear();
		updateButtonsIconColor();
	}
});
