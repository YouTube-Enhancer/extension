import type { ExtensionSendOnlyMessages, Messages, Nullable } from "@/src/types";

import { registry } from "@/src/features/_registry/featureRegistry";
import { setFeatureMenuConfig, setOnScreenDisplayConfig } from "@/src/ui/configProvider";
import { DEV_MODE } from "@/src/utils/config/env";
import { MESSAGE_ORIGIN } from "@/src/utils/messaging";

import { coreFeatures } from "./coreFeatures";
import { isValidFeatureUpdate, isValidStateReset } from "./featureUpdateValidation";

export function setupMessageListener(): () => void {
	const handler = (event: MessageEvent) => {
		if (event.source !== window) return;
		const message = event.data as Nullable<ExtensionSendOnlyMessages | Messages["response"]>;
		if (message?.origin !== MESSAGE_ORIGIN) return;
		void routeMessage(message);
	};

	window.addEventListener("message", handler);
	return () => window.removeEventListener("message", handler);
}

async function routeMessage(message: ExtensionSendOnlyMessages | Messages["response"]) {
	switch (message.type) {
		case "featureMenuOpenTypeChange":
			// The write notifies; coreFeatures rebinds the menu listeners through its own
			// subscription to the featureMenu slice, so there is no second call here.
			setFeatureMenuConfig({ openType: message.data.featureMenuOpenType });
			break;
		case "featureUpdate":
			// Untrusted page-world payload: reject anything that is not a registered feature with a
			// schema-valid config before it reaches the registry. A rejected message breaks here,
			// so it never reconciles and never sets the acknowledgement attribute — an ack for a
			// message we ignored would lie to the dev-mode test handshake.
			if (!isValidFeatureUpdate(message.data.id, message.data.config)) break;
			try {
				await registry.reconcileFeature(message.data.id, message.data.config, message.data.enabled);
			} finally {
				// Acknowledge this write's reconcile by its nonce, so only the write that
				// caused this update is the one reported as settled. Compiled out of
				// release builds, where DEV_MODE is statically false.
				if (DEV_MODE) {
					document.documentElement.setAttribute("yte-config-processing", message.data.nonce ?? "");
				}
			}
			break;
		case "languageChange":
			await coreFeatures.handleLanguageChange(message.data.language);
			break;
		case "onScreenDisplayConfigChange":
			setOnScreenDisplayConfig(message.data.onScreenDisplay);
			break;
		case "stateReset":
			// Only ids of stateful features may be reset; anything else is a forged payload.
			if (!isValidStateReset(message.data.ids)) break;
			registry.resetFeatureState(message.data.ids);
			break;
	}
}
