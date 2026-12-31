import type { z } from "zod/v4-mini";

import type EnUS from "@/public/locales/en-US.json.d";
import type { parentSetting } from "@/src/components/Settings/components/Setting";
import type { PlayerControllerState } from "@/src/features/maximizePlayerButton/utils";
import type { MiniPlayerRect } from "@/src/features/miniPlayer/controller";
import type { RememberedVolumes } from "@/src/features/rememberVolume/types";
import type { VideoHistoryStorage } from "@/src/features/videoHistory/types";
import type {
	AllButtonNames,
	buttonNameToSettingName,
	ButtonPlacement,
	configuration,
	configurationId,
	configurationKeys,
	MaybePromise,
	Nullable,
	Path,
	PathValue,
	TSelectFunc
} from "@/src/types";
export const coreFeatureKeys = ["featureMenu", "onScreenDisplay"] as const;
export type AnyFeatureBase =
	| FeatureBaseWithoutState<Exclude<FeatureKeys, FeatureKeysWithState>>
	| FeatureBaseWithState<FeatureKeysWithState>;

export type AttributionEntry = {
	label: TSelectFunc;
	url: string;
};

export type BooleanSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	component: "checkbox";
	/**
	 * Other features' switches to turn off, in the same save, when this checkbox is turned on: for a
	 * feature that takes over what those do.
	 */
	turnsOff?: Extract<configurationId, `${FeatureKeys}.enabled`>[];
};

export type ButtonsForFeature<F extends FeatureKeys> = {
	[K in keyof typeof buttonNameToSettingName]: (typeof buttonNameToSettingName)[K] extends F
		? K
		: never;
}[keyof typeof buttonNameToSettingName];

export type ColorPickerSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	component: "color-picker";
};

export type CoreFeatureKeys = (typeof coreFeatureKeys)[number];
export type DividerNode = {
	type: "divider";
};
export type FeatureBase<K extends FeatureKeys> = K extends FeatureKeysWithState
	? FeatureBaseWithState<K>
	: K extends Exclude<FeatureKeys, FeatureKeysWithState>
		? FeatureBaseWithoutState<K>
		: never;
export type FeatureBaseWithoutState<K extends Exclude<FeatureKeys, FeatureKeysWithState>> =
	FeatureMetadataBase<K> &
		FeatureMetadataWithoutState<K> &
		FeatureWithoutStateBranch<K> & {
			/**
			 * Optional buttons the feature can add/remove
			 * @remarks Only features with buttons can define this
			 */
			buttons?: K extends FeatureKeysWithButtons ? FeatureButton<K>[] : never;
			/**
			 * Schema for validation (used to build validation schema dynamically)
			 * @param config The configuration to validate
			 * @returns A promise that resolves when the validation has finished
			 */
			schema?: z.ZodMiniObject<ZodShapeExact<MustContainEnabled<configuration[K]>>>;
			/**
			 * Not allowed for feature without state
			 */
			stateSchema?: never;
		};
export type FeatureBaseWithState<K extends FeatureKeysWithState> = FeatureMetadataBase<K> &
	FeatureMetadataWithState<K> &
	FeatureWithStateBranch<K> & {
		/**
		 * Optional buttons the feature can add/remove
		 * @remarks Only features with buttons can define this
		 */
		buttons?: K extends FeatureKeysWithButtons ? FeatureButton<K>[] : never;
		/**
		 * Schema for validation (used to build validation schema dynamically)
		 * @param config The configuration to validate
		 * @returns A promise that resolves when the validation has finished
		 */
		schema?: z.ZodMiniObject<ZodShapeExact<MustContainEnabled<configuration[K]>>>;
		/**
		 * Schema for validating feature state (used to build validation schema dynamically)
		 * @remarks This is used to validate persisted state and ensure backward compatibility
		 */
		stateSchema?: z.ZodMiniObject<ZodShapeExact<FeatureState[FeatureStateKeys]>>;
	};
export type FeatureButton<K extends FeatureKeys = FeatureKeys> = {
	/**
	 * Adds a button to the feature
	 * @param {configuration[K]} options - Option to override the default configuration.
	 * @returns A promise that resolves when the button has been added.
	 */
	add: (options: configuration[K]) => Promise<void>;
	/**
	 * Optional label resolver for dynamic language updates.
	 * When provided, the button label will automatically update when the UI language changes.
	 * @returns The current translated label string.
	 */
	labelResolver?: () => string;
	/**
	 * The name of the feature this button belongs to
	 */
	name: K extends FeatureKeysWithButtons ? ButtonsForFeature<K> : never;
	/**
	 * Optional custom cleanup beyond the default (removeFeatureButton + removeEventListeners).
	 * Runs after the default cleanup.
	 * @param {ButtonPlacement} placement - The placement of the button being removed.
	 * @returns A promise that resolves when custom cleanup has finished.
	 */
	onRemove?: (placement?: ButtonPlacement) => MaybePromise<void>;
	/**
	 * Overrides the default remove behavior entirely.
	 * @param {ButtonPlacement} placement - The placement of the button to remove.
	 * @returns A promise that resolves when the button has been removed.
	 */
	remove?: (placement?: ButtonPlacement) => MaybePromise<void>;
	/**
	 * Checks if the feature should render a button
	 * @param {configuration[K]} config - The configuration to check.
	 * @returns A boolean indicating whether the feature should render a button.
	 */
	shouldRender?: (config: configuration[K]) => MaybePromise<boolean>;
};
export type FeatureDependencies = {
	/**
	 * List of pages that the feature is disabled on
	 */
	excludePages?: readonly PageType[];
	/**
	 * List of pages that the feature is enabled on
	 */
	includePages?: readonly PageType[];
};
export type FeatureKeys = {
	[K in configurationKeys]: ContainsEnabled<configuration[K]> extends true ? K : never;
}[configurationKeys];
export type FeatureKeysWithButtons =
	(typeof buttonNameToSettingName)[keyof typeof buttonNameToSettingName];
export type FeatureKeysWithState = {
	[K in keyof FeatureState]: FeatureKeyFromStateKey<K>;
}[keyof FeatureState];
export type FeatureMetadata<K extends FeatureKeys> = K extends FeatureKeysWithState
	? FeatureMetadataWithState<Extract<K, FeatureKeysWithState>>
	: FeatureMetadataWithoutState<Exclude<K, FeatureKeysWithState>>;
export type FeatureMetadataBase<K extends FeatureKeys> = {
	/**
	 * Optional button mappings (only features with buttons)
	 * @remarks Declares which button names this feature owns and where their config lives
	 */
	button?: {
		names: AllButtonNames[];
		path: "button" | "buttons";
	};
	/**
	 * Declared position of this feature's buttons inside a shared placement container (the player
	 * controls rows, the below-player row, the feature menu). Lower numbers render first.
	 * @remarks Optional, defaults to 0. Features that omit it, or that tie, fall back to a feature-id
	 * comparison, so the row order never depends on which feature chunk finished loading first.
	 */
	buttonOrder?: number;
	/**
	 * Default values for the feature. These values are used to build the defaultConfig.
	 * @remarks These values must contain the enabled property.
	 */
	defaults: MustContainEnabled<configuration[K]>;
	/**
	 * Optional dependencies for the feature
	 */
	dependencies?: FeatureDependencies;
	/**
	 * Unique identifier for the feature
	 */
	id: K;
	/**
	 * When to import and register this feature during startup.
	 * - 0 (default): Import immediately — global features, player controls, visual essentials
	 * - 1: Import after first paint — watch-page buttons, common hide features
	 * - 2: Import when idle — complex DOM observers, rare features, page-gated non-buttons
	 */
	loadPhase?: 0 | 1 | 2;
	/**
	 * Execution priority for the feature. Lower numbers execute first.
	 * @remarks Optional, defaults to 0 if not specified
	 */
	priority?: number;
	/**
	 * The shape of the configuration input.
	 * @remarks This means that the configuration input must have the exact same keys as the defaults.
	 */
	schemaInput: ZodShapeExact<MustContainEnabled<configuration[K]>>;
	/**
	 * Section title for the feature's settings
	 */
	sectionTitle?: TSelectFunc;
	/**
	 * Settings metadata for the feature's configuration UI
	 */
	settings: FeatureSettingsSection<NoInfer<K>>;
	/**
	 * How this feature's button `shouldRender` gate resolves (only meaningful for buttons that
	 * declare one): `config` when a settings value decides it (volumeBoost.mode), `environment`
	 * when page/DOM state decides it and can flip it at any time, `page` when page/DOM state
	 * decides it but the gate checks definitively within one pass (openTranscriptButton's
	 * bounded wait for the transcript section: absent after the wait means this page has no
	 * transcript).
	 * @remarks Placement reads this to choose the outcome for a gated-out button. An environment
	 * gate keeps the deferred 3s recheck in both the landed and never-landed case - the condition
	 * can become true later with no config change (and can leave again after the button landed).
	 * A config gate is terminal: `removed` when it flips off a landed button, `inactive` when it
	 * never landed, because only a config write can flip it and config writes re-run placement
	 * themselves - a recheck against it would retry every 3s forever. A `page` gate is terminal
	 * the same way, for the opposite reason: its own bounded wait already settled the question
	 * for this pass, so a recheck would only re-derive the same answer; the next placement pass
	 * (navigation, config change, controls rebind) re-evaluates it from scratch. Defaults to
	 * `environment`, the safe direction: a wrong environment kind costs a bounded retry, a wrong
	 * config or page kind would silently strand a button that could have appeared.
	 */
	shouldRenderGateKind?: ShouldRenderGateKind;
};
export type FeatureMetadataWithoutState<K extends FeatureKeys> = FeatureMetadataBase<K> & {
	/**
	 * Features without state do not require state schema input
	 * @remarks Not allowed when the feature does not have state
	 */
	stateSchemaInput?: never;
};
export type FeatureMetadataWithState<K extends FeatureKeysWithState> = FeatureMetadataBase<K> & {
	/**
	 * The shape of the state configuration input.
	 * @remarks This type is used to define the shape of the configuration input that is passed to the setState function.
	 * @remarks Required when the feature has state
	 */
	stateSchemaInput: ZodShapeExact<FeatureState[`state:${K}`]>;
};
export type FeatureSettingNode<F extends FeatureKeys> =
	| ActionNode
	| DividerNode
	| GroupNode<F>
	| SettingNode<F>
	| TextNode;
export type FeatureSettingsSection<F extends FeatureKeys> = FeatureSettingNode<F>[];

export type FeatureState = {
	"state:hideWatchedVideos": { shownCounts: Record<string, number> };
	"state:maximizePlayerButton": PlayerControllerState;
	"state:miniPlayer": {
		manualOverride: boolean;
		rect: Nullable<MiniPlayerRect>;
	};
	"state:playerSpeed": { playbackSpeed: number };
	"state:playlistReverseButton": { isReversed: boolean };
	"state:rememberVolume": RememberedVolumes;
	"state:showExactUploadDate": { storage: Record<string, string> };
	"state:videoHistory": { storage: VideoHistoryStorage };
};

export type FeatureStateAPI<K extends FeatureKeysWithState> = {
	getState: () => FeatureState[`state:${K}`];
	setState: (updater: (prev: FeatureState[`state:${K}`]) => FeatureState[`state:${K}`]) => void;
};

export type FeatureStateKeys = {
	[K in keyof FeatureState]: K;
}[keyof FeatureState];

export type FileNameTemplateSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	component: "file-name-template";
	error: TSelectFunc;
	hint: TSelectFunc;
	placeholdersLabel: TSelectFunc;
};
export type GroupNode<F extends FeatureKeys> = {
	attribution?: AttributionEntry[];
	children: FeatureSettingNode<F>[];
	section?: SettingsSectionId;
	type: "group";
};

export type KeyValueListSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	addLabel: TSelectFunc;
	channelIdLabel: TSelectFunc;
	component: "key-value-list";
	getChannelIdFromLinkLabel?: TSelectFunc;
	max: number;
	min: number;
	pasteLinkPlaceholder?: TSelectFunc;
	removeLabel: TSelectFunc;
	speedLabel: TSelectFunc;
	step: number;
};

export type MustContainEnabled<T> = ContainsEnabled<T> extends true ? T : never;

export type NavigationType =
	| `history`
	| `home`
	| `library`
	| `playlist:${string}`
	| `shorts:${string}`
	| `subscriptions`
	| `watch:${string}`
	| (string & {});

export type NonFeatureKeys = Exclude<configurationKeys, CoreFeatureKeys | FeatureKeys>;

export type NumberSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	component: "number";
	max: number;
	min: number;
	step: number;
};

export type ObjectSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	component: "css-editor";
};

export const pageTypes = [
	"channel_home",
	"channel_posts",
	"channel_streams",
	"channel_videos",
	"home",
	"live",
	"playlist",
	"search",
	"shorts",
	"subscriptions",
	"watch"
] as const;
/**
 * A settings row that runs a side effect instead of editing configuration. Like {@link DividerNode}
 * and {@link TextNode} it carries no config path, so it is declared in feature metadata and
 * resolved by the settings renderer rather than being bound to a value.
 */
export type ActionNode = {
	action: SettingActionId;
	label: TSelectFunc;
	title: TSelectFunc;
	type: "action";
};

export type PageType = (typeof pageTypes)[number];
export type PrefixedPath<K extends FeatureKeys> = K extends K
	? `${K}.${Path<configuration[K]>}`
	: never;
/** An ordered pick from a fixed set of options, stored one value per line, highest rank first. */
export type RankedListSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	addLabel: TSelectFunc;
	component: "ranked-list";
	moveDownLabel: TSelectFunc;
	moveUpLabel: TSelectFunc;
	optionsFrom: () => { label: TSelectFunc; value: string }[];
	removeLabel: TSelectFunc;
};
export type SelectSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	component: "select";
	options?: { label: TSelectFunc; value: PathValue<configuration, SettingId<F>> }[];
	optionsFrom?: () => { label: TSelectFunc; value: PathValue<configuration, SettingId<F>> }[];
};

/**
 * Which side effect an {@link ActionNode} runs. Kept a closed union rather than an arbitrary
 * string so metadata stays compile-time checked while remaining pure data: build scripts import
 * feature metadata in Node, so the handler this id resolves to has to live in the settings layer.
 */
export type SettingActionId = "clearShownCounts" | "clearVideoHistory";
export type SettingComponent<F extends FeatureKeys> = SettingNode<F>["component"];
export type SettingCondition<F extends FeatureKeys> =
	| SettingConditionWithFeature
	| SettingConditionWithoutFeature<F>;

export type SettingConfig<F extends FeatureKeys> =
	| (BooleanSettingConfig<F> & { id: BooleanPaths<F> })
	| (ColorPickerSettingConfig<F> & { id: StringPaths<F> })
	| (FileNameTemplateSettingConfig<F> & { id: StringPaths<F> })
	| (KeyValueListSettingConfig<F> & { id: StringPaths<F> })
	| (NumberSettingConfig<F> & { id: NumberPaths<F> })
	| (ObjectSettingConfig<F> & { id: StringPaths<F> })
	| (RankedListSettingConfig<F> & { id: StringPaths<F> })
	| (SelectSettingConfig<F> & { id: StringPaths<F> })
	| (SliderSettingConfig<F> & { id: NumberPaths<F> })
	| (StringListSettingConfig<F> & { id: StringPaths<F> })
	| (TextInputSettingConfig<F> & { id: StringPaths<F> });

export type SettingId<F extends FeatureKeys> = PrefixedPath<F>;
export type SettingNode<F extends FeatureKeys> = SettingConfig<F>;

export type SettingsSectionId = keyof EnUS["settings"]["sections"];

/**
 * How a button's `shouldRender` gate resolves: `config` when only a config write can flip it
 * (volumeBoost.mode), `environment` when page/DOM state can flip it at any time, `page` when
 * page/DOM state decides it but the gate itself checks definitively within one pass
 * (openTranscriptButton's bounded wait for the transcript section). Declared per feature as
 * {@link FeatureMetadataBase.shouldRenderGateKind}; placement reads it to decide the outcome
 * for a gated-out button.
 */
export type ShouldRenderGateKind = "config" | "environment" | "page";

export type SliderSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	component: "slider";
	max: number;
	min: number;
	step: number;
};

export type StringListSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	addLabel: TSelectFunc;
	component: "string-list";
	itemLabel: TSelectFunc;
	max?: number;
	removeLabel: TSelectFunc;
};

export type TextInputSettingConfig<F extends FeatureKeys> = BaseSettingConfig<F> & {
	component: "text-input";
	/** Shown in red under the input while {@link TextInputSettingConfig.isValid} rejects the current value. */
	error?: TSelectFunc;
	/** Always shown under the input, like the file-name template's hint. */
	hint?: TSelectFunc;
	input_type: "password" | "text";
	/** Pure predicate over the typed value; the input renders `error` while it returns false. */
	isValid?: (value: string) => boolean;
};

export type TextNode = {
	content: TSelectFunc;
	type: "text";
};

type BaseSettingConfig<F extends FeatureKeys> = {
	alwaysVisible?: boolean;
	disabledReason?: DisabledReasonFunc;
	disabledWhen?: SettingCondition<F>[];
	id: SettingId<F>;
	label: TSelectFunc;
	parentSetting?: DynamicParentSetting<F> | parentSetting;
	section?: SettingsSectionId;
	title: TSelectFunc;
	type?: never;
	visibleWhen?: SettingCondition<F>[];
};
type BooleanPaths<F extends FeatureKeys> = {
	[P in SettingId<F>]: PathValue<configuration, P> extends boolean ? P : never;
}[SettingId<F>];

type ConditionRule<K extends FeatureKeys, P extends PrefixedPath<K>> = {
	equals?: PathValue<configuration, P>;
	notEquals?: PathValue<configuration, P>;
	setting: P;
};

type ContainsEnabled<T> =
	// Direct enabled property
	T extends { enabled: boolean }
		? true
		: // Single-button wrapper
			T extends { button: { enabled: boolean } }
			? true
			: // Multi-button wrapper
				T extends { buttons: Record<string, { enabled: boolean }> }
				? true
				: // Recurse into other objects
					T extends object
					? {
							[K in keyof T]: ContainsEnabled<T[K]>;
						}[keyof T] extends true
						? true
						: false
					: false;
/** A disabled reason may depend on the full config (cross-feature conflicts); returning undefined falls back to the parentSetting gate text. */
type DisabledReasonFunc = (
	t: Parameters<TSelectFunc>[0],
	settings: configuration
) => string | undefined;
type DynamicParentSetting<F extends configurationKeys> = (
	settings: configuration[F],
	allSettings: configuration
) => Nullable<parentSetting>;
type FeatureKeyFromStateKey<K extends FeatureStateKeys> = K extends `state:${infer V}` ? V : never;

type FeatureWithoutStateBranch<K extends FeatureKeys> = LifecyclePairWithoutState<K> & {
	/**
	 * React to config changes
	 * @param config The configuration with the new values
	 * @returns A promise that resolves when the feature has handled the config change
	 */
	onConfigChange?: (config: configuration[K]) => MaybePromise<void>;
	/**
	 * Optional initialization that runs regardless of enabled state
	 * @param config The configuration with the initial values
	 * @returns A promise that resolves when the feature has finished initialization
	 */
	onInit?: (config: configuration[K]) => MaybePromise<void>;
	/**
	 * Called when the UI language changes. Use this to refresh any cached translated strings.
	 * Most features call `window.i18nextInstance.t(...)` inline and don't need this hook.
	 * Only implement this if the feature caches translated text in a variable.
	 */
	onLanguageChange?: () => MaybePromise<void>;
	/**
	 * Optional navigation callback
	 * @param config The configuration with the new values
	 * @param navigationType The navigation signature/type (e.g., "watch:VIDEO_ID", "playlist:PLAYLIST_ID")
	 * @returns A promise that resolves when the feature has handled the navigation change
	 */
	onNavigate?: (config: configuration[K], navigationType: NavigationType) => MaybePromise<void>;
	state?: never;
};

type FeatureWithStateBranch<K extends FeatureKeysWithState> = LifecyclePairWithState<K> & {
	/**
	 * Optional migration from legacy localStorage keys. Called during state hydration when persistState is true.
	 * Features that migrated from localStorage to the state system should implement this to preserve user data.
	 * @returns Merged legacy state, or undefined if no legacy data exists
	 */
	migrateFromLocalStorage?: () => MaybePromise<Partial<FeatureState[`state:${K}`]> | undefined>;
	/**
	 * React to config changes
	 * @param config The configuration with the new values
	 * @param stateAPI The feature state API
	 * @returns A promise that resolves when the feature has handled the config change
	 */
	onConfigChange?: (config: configuration[K], stateAPI: FeatureStateAPI<K>) => MaybePromise<void>;
	/**
	 * Initialization hook that runs if the feature is enabled
	 * @param config The configuration with the initial values
	 * @param stateAPI The feature state API
	 * @returns A promise that resolves when the feature has finished initialization
	 */
	onInit?: (config: configuration[K], stateAPI: FeatureStateAPI<K>) => MaybePromise<void>;
	/**
	 * Called when the UI language changes. Use this to refresh any cached translated strings.
	 * Most features call `window.i18nextInstance.t(...)` inline and don't need this hook.
	 * Only implement this if the feature caches translated text in a variable or bakes it into DOM during setup.
	 */
	onLanguageChange?: (stateAPI: FeatureStateAPI<K>) => MaybePromise<void>;
	/**
	 * Optional navigation callback
	 * @param config The configuration with the new values
	 * @param stateAPI The feature state API
	 * @param navigationType The navigation signature/type (e.g., "watch:VIDEO_ID", "playlist:PLAYLIST_ID")
	 * @returns A promise that resolves when the feature has handled the navigation change
	 */
	onNavigate?: (
		config: configuration[K],
		stateAPI: FeatureStateAPI<K>,
		navigationType: NavigationType
	) => MaybePromise<void>;
	/**
	 * Whether state should be persisted to browser storage
	 * @default false
	 */
	persistState?: boolean;
	/**
	 * Internal feature state
	 * @remarks This is intended for runtime data like caches, history, or tracking (e.g. watched videos)
	 * It is not exposed to user config and should not be mutated via config update utilities.
	 */
	state: FeatureState[`state:${K}`];
};

/**
 * A feature's enable and disable hooks are a required pair: implementing one without
 * the other is invalid. The registry validates this at runtime, and this union makes
 * it a compile-time error so a half-wired feature never builds.
 */
type LifecyclePairWithoutState<K extends FeatureKeys> =
	| {
			/**
			 * Runs when the feature is disabled. Required together with onEnable.
			 * @param config The configuration with the new values
			 * @returns A promise that resolves when the feature has finished disabling
			 */
			onDisable: (config: configuration[K]) => MaybePromise<void>;
			/**
			 * Runs when the feature is enabled. Required together with onDisable.
			 * @param config The configuration with the new values
			 * @returns A promise that resolves when the feature has finished enabling
			 */
			onEnable: (config: configuration[K]) => MaybePromise<void>;
	  }
	| {
			onDisable?: undefined;
			onEnable?: undefined;
	  };
/**
 * A feature's enable and disable hooks are a required pair: implementing one without
 * the other is invalid. The registry validates this at runtime, and this union makes
 * it a compile-time error so a half-wired feature never builds.
 */
type LifecyclePairWithState<K extends FeatureKeysWithState> =
	| {
			/**
			 * Runs when the feature is disabled. Required together with onEnable.
			 * @param config The configuration with the new values
			 * @param stateAPI The feature state API
			 * @returns A promise that resolves when the feature has finished disabling
			 */
			onDisable: (config: configuration[K], stateAPI: FeatureStateAPI<K>) => MaybePromise<void>;
			/**
			 * Runs when the feature is enabled. Required together with onDisable.
			 * @param config The configuration with the new values
			 * @param stateAPI The feature state API
			 * @returns A promise that resolves when the feature has finished enabling
			 */
			onEnable: (config: configuration[K], stateAPI: FeatureStateAPI<K>) => MaybePromise<void>;
	  }
	| {
			onDisable?: undefined;
			onEnable?: undefined;
	  };
type NumberPaths<F extends FeatureKeys> = {
	[P in SettingId<F>]: PathValue<configuration, P> extends number ? P : never;
}[SettingId<F>];

type RuleSet<K extends FeatureKeys> = {
	[P in PrefixedPath<K>]: ConditionRule<K, PrefixedPath<K>>;
}[PrefixedPath<K>];
type SettingConditionWithFeature = {
	[K in FeatureKeys]: RuleSet<K> & {
		feature: K;
	};
}[FeatureKeys];
type SettingConditionWithoutFeature<K extends FeatureKeys> = RuleSet<K> & { feature?: never };
type StringPaths<F extends FeatureKeys> = {
	[P in SettingId<F>]: PathValue<configuration, P> extends string ? P : never;
}[SettingId<F>];

type ZodShapeExact<T extends object> = {
	[K in keyof T]: z.ZodMiniType<T[K]>;
};
export function isActionNode(node: unknown): node is ActionNode {
	return hasType(node) && node.type === "action";
}

export function isDividerNode(node: unknown): node is DividerNode {
	return hasType(node) && node.type === "divider";
}

export function isGroupNode<F extends FeatureKeys>(node: unknown): node is GroupNode<F> {
	return hasType(node) && node.type === "group";
}

export function isSettingNode<F extends FeatureKeys>(node: unknown): node is SettingNode<F> {
	return hasType(node) && node.type === undefined;
}
export function isTextNode(node: unknown): node is TextNode {
	return hasType(node) && node.type === "text";
}
function hasType(value: unknown): value is { type?: string } {
	return (
		typeof value === "object" &&
		value !== null &&
		(!("type" in value) || typeof value.type === "string")
	);
}
