import type { FeatureBase, FeatureKeys, FeatureMetadata } from "@/src/features/_registry/types";
import type { configuration, MaybePromise, Nullable } from "@/src/types";

/**
 * Factory for features whose whole lifecycle is one operation: apply the feature's config to the
 * page, tear it down when the feature is off. The factory owns the lifecycle wiring so each
 * feature only writes `apply`:
 *
 * - `onEnable` / `onConfigChange` / `onNavigate` → `apply(config)`
 * - `onDisable` → `apply(null)` (tear down)
 *
 * `apply` must be idempotent: navigation and config changes re-run it against a page that is
 * already in the applied state. Prefer this over {@link createCssToggleFeature} when the applied
 * state is more than one body class, or when the applied state depends on config values (per-page
 * toggles, a CSS custom property, a second DOM write). Use `createCssToggleFeature` when the whole
 * feature is "add one class to `document.body` / remove it".
 */
export function createConfigToggleFeature<K extends FeatureKeys>(
	metadata: FeatureMetadata<K>,
	apply: (config: Nullable<configuration[K]>) => MaybePromise<void>
): FeatureBase<K> {
	return {
		...metadata,
		onConfigChange: (config: configuration[K]) => apply(config),
		onDisable: () => apply(null),
		onEnable: (config: configuration[K]) => apply(config),
		onNavigate: (config: configuration[K]) => apply(config)
	} as unknown as FeatureBase<K>;
}
