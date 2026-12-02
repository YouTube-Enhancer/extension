import type { FeatureKeys } from "@/src/features/_registry/types";

import { metadataRegistry } from "@/src/features/_registry/featureMetadataRegistry";
import { featureLightStateFeatureIds } from "@/src/features/_registry/generatedFeatureLightManifest";

/**
 * Boundary validation for the page-world `featureUpdate` message. The embedded script runs in
 * youtube.com's page main world, so the window-message listener is reachable by any page script
 * and only gates on a copyable origin string — the payload must be checked against the feature's
 * own schema before it can drive a lifecycle. Pure by design (no DOM, no registry calls) so it is
 * unit-testable: `metadataRegistry` is populated by its own eager glob of the metadata modules
 * when this module is imported.
 *
 * @returns `true` when `id` names a registered feature and `config` passes that feature's schema.
 */
export function isValidFeatureUpdate(id: unknown, config: unknown): boolean {
	if (typeof id !== "string") return false;
	// getSchema resolves the metadata by id and builds `z.object(schemaInput)` exactly the way the
	// registry's own validation path does; an unknown id resolves to undefined and is rejected.
	const schema = metadataRegistry.getSchema(id as FeatureKeys);
	if (!schema) return false;
	// zod objects strip unknown keys by default, so a superset config from an older sender still
	// parses; only values that contradict the schema are rejected.
	return schema.safeParse(config).success;
}

/**
 * Boundary validation for the page-world `stateReset` message: only ids of features that carry a
 * persisted state may have that state reset.
 *
 * @returns `true` when `ids` is an array whose every entry is a registered stateful feature id.
 */
export function isValidStateReset(ids: unknown): boolean {
	if (!Array.isArray(ids)) return false;
	return ids.every((entry: unknown) =>
		(featureLightStateFeatureIds as readonly string[]).includes(entry as string)
	);
}
