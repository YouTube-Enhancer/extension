import { createFeature } from "@/src/features/_registry/createFeature";
import { addFeatureButton, updateFeatureButtonTitle } from "@/src/features/buttonController";

import { metadata } from "./index.metadata";
import { disableMonoToStereo, enableMonoToStereo, isMonoStereoEnabled } from "./utils";

export default createFeature({
	...metadata,
	buttons: [
		{
			add: async ({ button: { fullscreenPlacement, placement } }) => {
				await addFeatureButton({
					buttonName: "monoToStereoButton",
					fullscreenPlacement,
					initialChecked: isMonoStereoEnabled(),
					isToggle: true,
					label:
						placement === "feature_menu"
							? window.i18nextInstance.t(
									(t) => t.pages.content.features.monoToStereoButton.button.label
								)
							: window.i18nextInstance.t(
									(t) =>
										t.pages.content.features.monoToStereoButton.button.toggle[
											isMonoStereoEnabled() ? "on" : "off"
										]
								),
					labelResolver: () => {
						const enabled = isMonoStereoEnabled();
						return placement === "feature_menu"
							? window.i18nextInstance.t(
									(t) => t.pages.content.features.monoToStereoButton.button.label
								)
							: window.i18nextInstance.t(
									(t) =>
										t.pages.content.features.monoToStereoButton.button.toggle[
											enabled ? "on" : "off"
										]
								);
					},
					listener: (checked) => {
						if (checked) enableMonoToStereo();
						else disableMonoToStereo();

						updateFeatureButtonTitle(
							"monoToStereoButton",
							window.i18nextInstance.t(
								(t) =>
									t.pages.content.features.monoToStereoButton.button.toggle[
										isMonoStereoEnabled() ? "on" : "off"
									]
							)
						);
					},
					placement
				});
			},
			name: "monoToStereoButton"
		}
	]
});
