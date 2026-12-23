import "./index.css";

import { createFeature } from "@/src/features/_registry/createFeature";

import { metadata } from "./index.metadata";
import { setupExactDates, teardownExactDates } from "./utils";

export default createFeature({
	...metadata,
	onDisable: () => {
		teardownExactDates();
	},
	onEnable: (_config, stateAPI) => {
		// The state API is the persistent date cache: reads hydrate card fetches, writes
		// persist them (upload dates never change, so each video is fetched once ever, within
		// budget: past MAX_SESSION_FETCHES the session keeps the relative dates it has).
		setupExactDates(stateAPI);
	},
	onNavigate: () => {
		teardownExactDates();
		setupExactDates();
	},
	persistState: true,
	state: {
		storage: {}
	}
});
