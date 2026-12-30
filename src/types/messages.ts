import type EnUS from "@/public/locales/en-US.json.d";
import type {
	AnyFeatureBase,
	CoreFeatureKeys,
	FeatureKeys,
	FeatureKeysWithState,
	FeatureState,
	NonFeatureKeys
} from "@/src/features/_registry/types";
import type { FeatureMenuOpenType } from "@/src/features/buttonController/types";
import type { AvailableLocales } from "@/src/i18n/constants";

import type { configuration, TSelectorFunc } from "./config";
import type { Brand, Nullable, Path, PathValue, Prettify } from "./utility";

export type ActionMessage<Type extends string, D = undefined> = Prettify<
	BaseMessage<"request_action", "content"> & {
		data: D;
		type: Type;
	}
>;
export type Author = Brand<string, "author">;
export type BaseMessage<T extends MessageAction, S extends MessageSource> = {
	action: T;
	extensionId?: string;
	origin?: "yte-messaging";
	requestId?: string;
	sequence?: number;
	source: S;
	tabId?: number;
	timestamp?: number;
};
export type ContentSendOnlyMessageMappings = {
	backgroundPlayers: SendDataMessage<"send_data", "content", "backgroundPlayers">;
	featureStateUpdate: SendDataMessage<
		"send_data",
		"content",
		"featureStateUpdate",
		{ id: FeatureKeys; state: unknown }
	>;
	pageLoaded: SendDataMessage<"send_data", "content", "pageLoaded">;
	setVolumeBoostAmount: SendDataMessage<"send_data", "content", "setVolumeBoostAmount", number>;
	/**
	 * ⚠ Test-only entrypoint.
	 * Directly writes to browser.storage.local via content script pipeline.
	 * Exists solely to support E2E tests (Playwright). Not a runtime feature.
	 */
	test_setConfigValue: SendDataMessage<
		"send_data",
		"content",
		"test_setConfigValue",
		{
			key: Path<configuration>;
			/** Per-write acknowledgement token: the reply is this nonce on yte-config-processing. */
			nonce: string;
			value: PathValue<configuration, Path<configuration>>;
		}
	>;
};
export type ContentSendOnlyMessages =
	ContentSendOnlyMessageMappings[keyof ContentSendOnlyMessageMappings];
export type ContentToBackgroundSendOnlyMessageMappings = {
	/**
	 * Asks the background worker to save a screenshot under the configured
	 * Downloads-relative subfolder via `chrome.downloads`. A blob URL created in
	 * the content script is unusable in the worker, so the image crosses as a
	 * data URL and the worker builds the final Downloads-relative path from the
	 * stored screenshotButton config; the filename sent here is the plain file
	 * name (no separators), never a path chosen by the caller.
	 */
	downloadScreenshot: ActionMessage<"downloadScreenshot", { dataUrl: string; filename: string }>;
	/**
	 * Asks the background worker to fetch a locale file at extension origin and return the
	 * parsed messages. Chrome ≥157 refuses `chrome-extension://` loads initiated from any
	 * context inside the youtube.com document — the content script's isolated world included —
	 * so only the worker, which has no frame, can read the file. The content script relays this
	 * for the page-side i18n request; it never fetches extension resources itself.
	 */
	getTranslations: ActionMessage<"getTranslations", { locale: AvailableLocales }>;
	/**
	 * Asks the background worker to inject the page-world embedded bundle with
	 * `chrome.scripting.executeScript({ world: "MAIN" })`. Only the content script sends it:
	 * the window-message relay forwards `request_action` messages only for `pauseBackgroundPlayers`.
	 */
	injectEmbedded: ActionMessage<"injectEmbedded">;
	pauseBackgroundPlayers: ActionMessage<"pauseBackgroundPlayers">;
};
export type ContentToBackgroundSendOnlyMessages =
	ContentToBackgroundSendOnlyMessageMappings[keyof ContentToBackgroundSendOnlyMessageMappings];
export type CrowdinLanguageProgressResponse = {
	data: {
		data: {
			approvalProgress: number;
			language: {
				androidCode: string;
				dialectOf: Nullable<string>;
				editorCode: string;
				id: string;
				locale: string;
				name: string;
				osxCode: string;
				osxLocale: string;
				pluralCategoryNames: string[];
				pluralExamples: string[];
				pluralRules: string;
				textDirection: string;
				threeLettersCode: string;
				twoLettersCode: string;
			};
			languageId: string;
			phrases: {
				approved: number;
				preTranslateAppliedTo: number;
				total: number;
				translated: number;
			};
			translationProgress: number;
			words: {
				approved: number;
				preTranslateAppliedTo: number;
				total: number;
				translated: number;
			};
		};
	}[];
	pagination: {
		limit: number;
		offset: number;
	};
};
export type DataResponseMessage<
	Type extends string,
	D = undefined,
	S extends MessageSource = "extension"
> = Prettify<
	BaseMessage<"data_response", S> & {
		data: D;
		type: Type;
	}
>;
export type DevToolsDataResponseMessage<Type extends DevToolsMessageType, D = undefined> = Prettify<
	DataResponseMessage<Type, D> & {
		extensionId: string;
		requestId: string;
		tabId: number;
	}
>;
export type DevToolsMessageMappings = Pick<MessageMappings, DevToolsMessageType>;
export type DevToolsMessages = DevToolsMessageMappings[keyof DevToolsMessageMappings];
export type DevToolsMessageType = {
	[K in keyof MessageMappings]: K extends `devtools_${string}` ? K : never;
}[keyof MessageMappings];
export type DevToolsRequestDataMessage<
	Type extends string,
	D = undefined,
	S extends MessageSource = "devtools"
> = Prettify<
	RequestDataMessage<Type, D, S> & {
		extensionId: string;
		requestId: string;
		tabId: number;
		timestamp: number;
	}
>;
export type ExtensionSendOnlyMessageMappings = {
	featureMenuOpenTypeChange: DataResponseMessage<
		"featureMenuOpenTypeChange",
		{ featureMenuOpenType: FeatureMenuOpenType }
	>;
	featureUpdate: DataResponseMessage<
		"featureUpdate",
		{ config: configuration[FeatureKeys]; enabled: boolean; id: FeatureKeys; nonce?: string }
	>;
	languageChange: DataResponseMessage<"languageChange", { language: AvailableLocales }>;
	onScreenDisplayConfigChange: DataResponseMessage<
		"onScreenDisplayConfigChange",
		{ onScreenDisplay: configuration["onScreenDisplay"] }
	>;
	stateReset: DataResponseMessage<"stateReset", { ids: FeatureKeysWithState[] }>;
};
export type ExtensionSendOnlyMessages =
	ExtensionSendOnlyMessageMappings[keyof ExtensionSendOnlyMessageMappings];
export type FilterMessagesBySource<T extends Messages, S extends MessageSource> = {
	[K in keyof T]: Extract<T[K], { source: S }>;
};
export type MessageAction = "data_response" | "request_action" | "request_data" | "send_data";
export type MessageMappings = Prettify<{
	devtools_clear_performance_metrics: {
		request: DevToolsRequestDataMessage<"devtools_clear_performance_metrics">;
		response: DevToolsDataResponseMessage<
			"devtools_clear_performance_metrics",
			{ cleared: boolean }
		>;
	};
	devtools_get_all_feature_configs: {
		request: DevToolsRequestDataMessage<"devtools_get_all_feature_configs">;
		response: DevToolsDataResponseMessage<
			"devtools_get_all_feature_configs",
			{ configs: { [K in FeatureKeys]?: configuration[K] } }
		>;
	};
	devtools_get_core_config: {
		request: DevToolsRequestDataMessage<"devtools_get_core_config">;
		response: DevToolsDataResponseMessage<"devtools_get_core_config", { config: configuration }>;
	};
	devtools_get_feature_config: {
		request: DevToolsRequestDataMessage<"devtools_get_feature_config", { id: FeatureKeys }>;
		response: DevToolsDataResponseMessage<
			"devtools_get_feature_config",
			{ config?: configuration[FeatureKeys]; id: FeatureKeys }
		>;
	};
	devtools_get_feature_state: {
		request: DevToolsRequestDataMessage<"devtools_get_feature_state", { id: FeatureKeysWithState }>;
		response: DevToolsDataResponseMessage<
			"devtools_get_feature_state",
			{ id: FeatureKeysWithState; state: FeatureState[`state:${FeatureKeysWithState}`] }
		>;
	};
	devtools_get_features: {
		request: DevToolsRequestDataMessage<"devtools_get_features">;
		response: DevToolsDataResponseMessage<"devtools_get_features", { features: AnyFeatureBase[] }>;
	};
	devtools_get_performance_metrics: {
		request: DevToolsRequestDataMessage<"devtools_get_performance_metrics">;
		response: DevToolsDataResponseMessage<
			"devtools_get_performance_metrics",
			{ errors: unknown[]; metrics: unknown[] }
		>;
	};
	devtools_invalidate_cache: {
		request: DevToolsRequestDataMessage<"devtools_invalidate_cache", { keys: string[] }>;
		response: DevToolsDataResponseMessage<"devtools_invalidate_cache", { ok: boolean }>;
	};
	devtools_toggle_feature: {
		request: DevToolsRequestDataMessage<
			"devtools_toggle_feature",
			{ enabled: boolean; id: FeatureKeys; path: string }
		>;
		response: DevToolsDataResponseMessage<
			"devtools_toggle_feature",
			{ enabled: boolean; id: FeatureKeys }
		>;
	};
	devtools_update_core_config: {
		request: DevToolsRequestDataMessage<
			"devtools_update_core_config",
			{ path: CoreFeatureKeys | NonFeatureKeys; value: unknown }
		>;
		response: DevToolsDataResponseMessage<
			"devtools_update_core_config",
			{ config: Pick<configuration, CoreFeatureKeys | NonFeatureKeys> }
		>;
	};
	devtools_update_feature_config: {
		request: DevToolsRequestDataMessage<
			"devtools_update_feature_config",
			{ id: FeatureKeys; path: string; value: unknown }
		>;
		response: DevToolsDataResponseMessage<
			"devtools_update_feature_config",
			{ config?: configuration[FeatureKeys]; id: FeatureKeys }
		>;
	};
	extensionURL: {
		request: RequestDataMessage<"extensionURL">;
		response: DataResponseMessage<"extensionURL", { extensionURL: string }>;
	};
	options: {
		request: RequestDataMessage<"options">;
		response: DataResponseMessage<"options", { options: configuration }>;
	};
	state: {
		request: RequestDataMessage<"state">;
		response: DataResponseMessage<
			"state",
			{ [K in FeatureKeysWithState]: FeatureState[`state:${K}`] }
		>;
	};
	/**
	 * The page-world embedded script cannot fetch `chrome-extension://` resources itself —
	 * Chrome ≥157 refuses the frame's cross-origin load — so it asks the content script (isolated
	 * world, where the same fetch is allowed) to read the locale file and return the parsed
	 * messages. A URL would be useless to the page; the data crosses instead.
	 */
	translations: {
		request: RequestDataMessage<"translations", { locale: AvailableLocales }>;
		response: DataResponseMessage<
			"translations",
			/** `null` = the file could not be read; the page turns that into a throw. */
			{ locale: AvailableLocales; translations: Nullable<EnUS> }
		>;
	};
}>;
export type Messages = MessageMappings[keyof MessageMappings];
export type MessageSource = "content" | "devtools" | "extension";
export type Notification = {
	action: NotificationAction;
	id: number;
	message: TSelectorFunc;
	progress?: number;
	removeAfterMs?: number;
	timestamp?: number;
	type: NotificationType;
};
export type NotificationAction = "reset_settings" | undefined;
export type NotificationType = "error" | "info" | "success" | "warning";
export type RequestDataMessage<
	Type extends string,
	D = undefined,
	S extends MessageSource = "content"
> = Prettify<
	BaseMessage<"request_data", S> & {
		data: D;
		type: Type;
	}
>;
export type SendDataMessage<
	T extends MessageAction,
	S extends MessageSource,
	Type extends string,
	D = undefined
> = Prettify<
	BaseMessage<T, S> & {
		data: D;
		type: Type;
	}
>;
