import { createFeature } from "@/src/features/_registry/createFeature";
import { addFeatureButton } from "@/src/features/buttonController";
import { flipVideoVertical } from "@/src/features/flipVideoButtons/utils";

import { metadata } from "./index.metadata";
import { flipVideoHorizontal } from "./utils";

export default createFeature({
	...metadata,
	buttons: [
		{
			add: async ({
				buttons: {
					flipVideoHorizontalButton: { fullscreenPlacement, placement }
				}
			}) => {
				await addFeatureButton({
					buttonName: "flipVideoHorizontalButton",
					fullscreenPlacement,
					listener: () => flipVideoHorizontal(),
					placement
				});
			},
			name: "flipVideoHorizontalButton"
		},
		{
			add: async ({
				buttons: {
					flipVideoVerticalButton: { fullscreenPlacement, placement }
				}
			}) => {
				await addFeatureButton({
					buttonName: "flipVideoVerticalButton",
					fullscreenPlacement,
					listener: () => flipVideoVertical(),
					placement
				});
			},
			name: "flipVideoVerticalButton"
		}
	]
});
