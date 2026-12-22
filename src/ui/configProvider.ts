import type { FeatureKeys } from "@/src/features/_registry/types";
import type { configuration, Nullable } from "@/src/types";

import { featureConfigManager } from "@/src/features/_registry/featureConfigManager";
import { metadataRegistry } from "@/src/features/_registry/featureMetadataRegistry";
import { resolveEnabled } from "@/src/features/_registry/featureRegistryCore";
import { deepEqual } from "@/src/utils/deepEqual";
import { waitForSpecificMessage } from "@/src/utils/messaging";

/**
 * Single in-page store for extension configuration (the config store).
 *
 * Sole writer into the per-feature cache and the core slices, and the read seam feature modules
 * go through (`getConfig` / `getConfigOr`). Seeded from the content script at bootstrap, re-seeded
 * on SPA navigation, and kept in sync by storage-change broadcasts. Orchestrator config changes
 * go through applyFeatureConfig, not setLast.
 *
 * `subscribe` reports targeted writes: one `feature` change per applyFeatureConfig, one `core`
 * change per core-slice setter. `seed` / `reseedForNavigation` resync the whole store and report
 * a single `resync` change instead of one event per key - a resync re-establishes state rather
 * than moving one value - so a subscriber that caches a value re-reads from the store on resync.
 */

/** What `subscribe` reports: a single feature write, a single core-slice write, or a resync. */
export type ConfigChange =
	| CoreSliceChange
	| { config: configuration[FeatureKeys]; id: FeatureKeys; type: "feature" }
	| { snapshot: configuration; type: "resync" };

type ConfigChangeListener = (change: ConfigChange) => void;

type ConfigProviderState = {
	core: Partial<CoreSlices>;
	snapshot: Nullable<configuration>;
};

/** One core-slice write. Mapped so narrowing on `slice` narrows `config` too. */
type CoreSliceChange = {
	[Slice in CoreSliceName]: { config: CoreSlices[Slice]; slice: Slice; type: "core" };
}[CoreSliceName];

type CoreSliceName = "deepDarkCSS" | "featureMenu" | "onScreenDisplay";

type CoreSlices = Pick<configuration, CoreSliceName>;

type ReconcileAfterPageLoadedOptions = {
	getAll: () => { defaults: configuration[FeatureKeys]; id: FeatureKeys }[];
	reconcile: (
		id: FeatureKeys,
		config: configuration[FeatureKeys],
		enabled: boolean
	) => Promise<void>;
};

const state: ConfigProviderState = {
	core: {},
	snapshot: null
};

/** Copied before each emit so a listener may unsubscribe while the notification is in flight. */
const listeners = new Set<ConfigChangeListener>();

/** Sole write path for a feature's last config. Orchestrator config changes use this. */
export function applyFeatureConfig<K extends FeatureKeys>(id: K, config: configuration[K]): void {
	writeFeatureConfig(id, config);
	notify({ config, id, type: "feature" });
}

export async function fetchOptions(): Promise<configuration> {
	const {
		data: { options }
	} = await waitForSpecificMessage("options", "request_data", "content");
	return options;
}

/**
 * Soft read of a feature's last applied config: `undefined` until the feature has been seeded,
 * and it never throws. Prefer `getConfigOr` with metadata defaults when a value is required.
 */
export function getConfig<K extends FeatureKeys>(id: K): configuration[K] | undefined {
	return featureConfigManager.getLast(id);
}

/** Read of any feature's cached config, falling back to the supplied defaults when unseeded. */
export function getConfigOr<K extends FeatureKeys>(
	id: K,
	fallback: configuration[K]
): configuration[K] {
	return featureConfigManager.getLastOr(id, fallback);
}

export function getDeepDarkCSSConfig(): Nullable<CoreSlices["deepDarkCSS"]> {
	const {
		core: { deepDarkCSS }
	} = state;
	return deepDarkCSS ?? null;
}

export function getFeatureMenuConfig(): Nullable<CoreSlices["featureMenu"]> {
	const {
		core: { featureMenu }
	} = state;
	return featureMenu ?? null;
}

export function getOnScreenDisplayConfig(): Nullable<CoreSlices["onScreenDisplay"]> {
	const {
		core: { onScreenDisplay }
	} = state;
	return onScreenDisplay ?? null;
}

export function getSnapshot(): Nullable<configuration> {
	return state.snapshot;
}

export function hasSeeded(): boolean {
	return state.snapshot !== null;
}

/**
 * Catch-up after the content script starts forwarding storage changes. Seeds from a fresh
 * options read, then reconciles any feature whose config the orchestrator has not applied yet.
 */
export async function reconcileAfterPageLoaded(
	options: ReconcileAfterPageLoadedOptions
): Promise<void> {
	const currentOptions = await fetchOptions();
	// Baseline = what the orchestrator last applied, captured BEFORE seed overwrites the cache
	// with the fresh read; comparing after seed compares the snapshot to itself.
	const baseline = new Map<string, unknown>();
	for (const feature of options.getAll()) {
		baseline.set(feature.id, getConfigOr(feature.id, feature.defaults));
	}
	seed(currentOptions);
	for (const feature of options.getAll()) {
		const { id } = feature;
		const { [id]: current } = currentOptions;
		if (!current) continue;
		const last = baseline.get(id);
		if (deepEqual(last, current)) continue;
		await options.reconcile(id, current, resolveEnabled(current));
	}
}

/** Navigation re-read: fetch current options, seed the provider, return the snapshot. */
export async function reseedForNavigation(): Promise<configuration> {
	return seed(await fetchOptions());
}

export function seed(snapshot: configuration): configuration {
	state.snapshot = snapshot;
	applyCoreSlicesFromSnapshot(snapshot);
	applyFeatureConfigsFromSnapshot(snapshot);
	notify({ snapshot, type: "resync" });
	return snapshot;
}

export function setCoreConfigs(partial: Partial<CoreSlices>): void {
	const { deepDarkCSS, featureMenu, onScreenDisplay } = partial;
	if (deepDarkCSS !== undefined) setDeepDarkCSSConfig(deepDarkCSS);
	if (featureMenu !== undefined) setFeatureMenuConfig(featureMenu);
	if (onScreenDisplay !== undefined) setOnScreenDisplayConfig(onScreenDisplay);
}

export function setDeepDarkCSSConfig(config: CoreSlices["deepDarkCSS"]): void {
	state.core.deepDarkCSS = config;
	mergeSnapshotWithCore({ deepDarkCSS: config });
	notify({ config, slice: "deepDarkCSS", type: "core" });
}

export function setFeatureMenuConfig(config: CoreSlices["featureMenu"]): void {
	state.core.featureMenu = config;
	mergeSnapshotWithCore({ featureMenu: config });
	notify({ config, slice: "featureMenu", type: "core" });
}

export function setOnScreenDisplayConfig(config: CoreSlices["onScreenDisplay"]): void {
	state.core.onScreenDisplay = config;
	mergeSnapshotWithCore({ onScreenDisplay: config });
	notify({ config, slice: "onScreenDisplay", type: "core" });
}

/**
 * Observe config writes. Returns an unsubscribe fn. Listeners run synchronously inside the
 * write that triggered them, and a listener that throws is logged rather than breaking the write.
 */
export function subscribe(listener: ConfigChangeListener): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

function applyCoreSlicesFromSnapshot(snapshot: configuration): void {
	state.core = {
		deepDarkCSS: snapshot.deepDarkCSS,
		featureMenu: snapshot.featureMenu,
		onScreenDisplay: snapshot.onScreenDisplay
	};
}

function applyFeatureConfigsFromSnapshot(snapshot: configuration): void {
	for (const { id } of metadataRegistry.getAll()) {
		const { [id]: config } = snapshot;
		if (config === undefined) continue;
		// Silent write: the resync notification above already covers every key this loop moves.
		writeFeatureConfig(id, config);
	}
}

function mergeSnapshotWithCore(partial: Partial<CoreSlices>): void {
	if (!state.snapshot) return;
	const { snapshot } = state;
	state.snapshot = {
		...snapshot,
		...(partial.deepDarkCSS !== undefined ? { deepDarkCSS: partial.deepDarkCSS } : {}),
		...(partial.featureMenu !== undefined ? { featureMenu: partial.featureMenu } : {}),
		...(partial.onScreenDisplay !== undefined ? { onScreenDisplay: partial.onScreenDisplay } : {})
	};
}

function notify(change: ConfigChange): void {
	for (const listener of [...listeners]) {
		try {
			listener(change);
		} catch (error) {
			console.error("[configProvider] config change listener failed", error);
		}
	}
}

function writeFeatureConfig<K extends FeatureKeys>(id: K, config: configuration[K]): void {
	featureConfigManager.setLast(id, config);
}
