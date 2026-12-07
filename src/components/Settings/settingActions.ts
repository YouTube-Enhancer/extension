import browser from "webextension-polyfill";

import type { SettingActionId } from "@/src/features/_registry/types";
import type { AddNotification } from "@/src/hooks/useNotifications/context";
import type { i18nInstanceType } from "@/src/i18n";

export type SettingActionContext = {
	addNotification: AddNotification;
	t: i18nInstanceType["t"];
};

/**
 * Side effects for the action ids declared in feature metadata. The handlers live here rather than
 * in the metadata itself because build scripts import feature metadata in Node, so metadata has to
 * stay free of browser APIs.
 */
export const settingActionHandlers: Record<
	SettingActionId,
	(context: SettingActionContext) => Promise<void>
> = {
	clearVideoHistory: async ({ addNotification, t }) => {
		const confirmed = window.confirm(
			t((translations) => translations.pages.options.extras.clearWatchHistory.confirmAlert)
		);
		if (!confirmed) return;
		// Removing the key (rather than writing an empty map) is what makes storageForwarding
		// broadcast `stateReset`, so an open YouTube tab drops its in-memory copy of the history
		// instead of writing the just-cleared entries back after the wipe.
		await browser.storage.local.remove("state:videoHistory");
		addNotification(
			"success",
			(translations) => translations.pages.options.extras.clearWatchHistory.success
		);
	}
};
