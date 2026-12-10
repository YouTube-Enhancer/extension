import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { makeMaximizeTask, minimizePlayer } from "@/src/features/maximizePlayerButton/utils";

import { metadata } from "./index.metadata";

/**
 * Both lifecycle hooks start the same retry. The shared task reports success only once YouTube's
 * theater flip has landed (isMaximizeLanded), not as soon as body[yte-maximized] is set:
 * maximizePlayer sets that attribute before the flip, so a swallowed size-button click used to end
 * the retry on its first attempt and leave the maximize CSS applied to a non-theater layout for
 * the rest of the page, which is the squished player reported in #1301.
 */
function startMaximizeRetry(): void {
	void registry.playerRetry("automaticallyMaximizePlayer", [makeMaximizeTask()], ["maximize"], {
		maxAttempts: 60,
		overallTimeout: 45000,
		waitForLoaded: true
	});
}

export default createFeature({
	...metadata,
	onDisable: () => minimizePlayer(),
	onEnable: startMaximizeRetry,
	onNavigate: startMaximizeRetry
});
