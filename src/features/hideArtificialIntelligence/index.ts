import { createConfigToggleFeature } from "@/src/features/_registry/createConfigToggleFeature";
import {
	applyChatFrameHide,
	removeChatFrameHide
} from "@/src/features/hideArtificialIntelligence/utils";
import { modifyElementClassList } from "@/src/utils/dom/classList";

import "./index.css";
import { metadata } from "./index.metadata";

export default createConfigToggleFeature(metadata, (config) => {
	const enabled = config?.enabled ?? false;
	modifyElementClassList(enabled ? "add" : "remove", {
		className: "yte-hide-ai",
		element: document.body
	});
	if (enabled) applyChatFrameHide();
	else removeChatFrameHide();
});
