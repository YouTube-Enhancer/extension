import type { FeatureKeys } from "@/src/features/_registry/types";
import type { configuration } from "@/src/types";

/**
 * The per-feature cache behind the config store's read seam (`configProvider.getConfig` /
 * `getConfigOr`). Store-internal: `src/ui/configProvider.ts` is the only module allowed to
 * import it, and it is the only writer (`setLast`). Feature modules and registry internals
 * read through configProvider, so this is never a second public answer.
 *
 * `getLast` never throws: unseeded features return undefined. Callers that need a value use
 * `getConfigOr` with metadata defaults, or receive config directly from lifecycle callbacks
 * (which fall back to defaults).
 */
class FeatureConfigManager {
	private lastConfig = new Map<FeatureKeys, configuration[FeatureKeys]>();

	/** Soft read. Undefined until the feature has been seeded. */
	getLast<K extends FeatureKeys>(id: K): configuration[K] | undefined {
		return this.lastConfig.get(id) as configuration[K] | undefined;
	}

	getLastOr<K extends FeatureKeys>(id: K, fallback: configuration[K]): configuration[K] {
		return (this.lastConfig.get(id) ?? fallback) as configuration[K];
	}

	setLast<K extends FeatureKeys>(id: K, config: configuration[K]) {
		this.lastConfig.set(id, config);
	}
}

export const featureConfigManager = new FeatureConfigManager();
