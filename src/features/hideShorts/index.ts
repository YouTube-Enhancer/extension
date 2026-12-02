import { createConfigToggleFeature } from "@/src/features/_registry/createConfigToggleFeature";
import { applyShortsVisibility } from "@/src/features/hideShorts/utils";

import "./index.css";
import { metadata } from "./index.metadata";

export default createConfigToggleFeature(metadata, (config) => {
	if (!config) {
		applyShortsVisibility({
			channel: false,
			home: false,
			search: false,
			sidebar: false,
			subscriptions: false,
			videos: false
		});
		return;
	}
	const {
		channel: { enabled: channel },
		home: { enabled: home },
		search: { enabled: search },
		sidebar: { enabled: sidebar },
		subscriptions: { enabled: subscriptions },
		videos: { enabled: videos }
	} = config;
	applyShortsVisibility({ channel, home, search, sidebar, subscriptions, videos });
});
