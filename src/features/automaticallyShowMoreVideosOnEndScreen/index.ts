import { createConfigToggleFeature } from "@/src/features/_registry/createConfigToggleFeature";
import {
	hideMoreVideosOnEndScreen,
	showMoreVideosOnEndScreen
} from "@/src/features/automaticallyShowMoreVideosOnEndScreen/utils";

import "./index.css";
import { metadata } from "./index.metadata";

export default createConfigToggleFeature(metadata, (config) => {
	if (config?.enabled) showMoreVideosOnEndScreen();
	else hideMoreVideosOnEndScreen();
});
