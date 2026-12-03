import { createConfigToggleFeature } from "@/src/features/_registry/createConfigToggleFeature";
import { modifyElementClassList } from "@/src/utils/dom/classList";

import "./index.css";
import { metadata } from "./index.metadata";

export default createConfigToggleFeature(metadata, (config) => {
	if (!config) {
		modifyElementClassList("remove", {
			className: "yte-videos-per-row",
			element: document.body
		});
		document.documentElement.style.removeProperty("--yte-videos-per-row-count");
		return;
	}
	modifyElementClassList(config.enabled ? "add" : "remove", {
		className: "yte-videos-per-row",
		element: document.body
	});
	document.documentElement.style.setProperty(
		"--yte-videos-per-row-count",
		String(config.videosPerRow)
	);
});
