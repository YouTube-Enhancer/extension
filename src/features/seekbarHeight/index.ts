import { createConfigToggleFeature } from "@/src/features/_registry/createConfigToggleFeature";
import { modifyElementClassList } from "@/src/utils/dom/classList";

import "./index.css";
import { metadata } from "./index.metadata";

/**
 * The height reaches the player through the stylesheet: the body classes arm the rules in
 * index.css and the custom property carries the configured pixel value, so nothing depends on the
 * progress bar existing when the lifecycle runs - the rules match whenever the player renders it,
 * and a config change or navigation re-asserts the same writes (idempotent by construction).
 */
export default createConfigToggleFeature(metadata, (config) => {
	const enabled = config?.enabled === true;
	const hideThumb = enabled && config?.hideThumb === true;
	modifyElementClassList(enabled ? "add" : "remove", {
		className: "yte-seekbar-height",
		element: document.body
	});
	modifyElementClassList(hideThumb ? "add" : "remove", {
		className: "yte-seekbar-height-hide-thumb",
		element: document.body
	});
	if (enabled && config) {
		document.documentElement.style.setProperty("--yte-seekbar-height", `${config.height}px`);
	} else {
		document.documentElement.style.removeProperty("--yte-seekbar-height");
	}
});
