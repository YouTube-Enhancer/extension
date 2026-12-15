import { beforeEach, describe, expect, test, vi } from "vitest";

import type { NavigationPipelineDeps } from "@/src/features/_registry/featureNavigationPipeline";
import type { AnyFeatureBase, FeatureKeys } from "@/src/features/_registry/types";
import type { configuration } from "@/src/types";

import {
	runColdLoadEnablement,
	runNavigationPipeline
} from "@/src/features/_registry/featureNavigationPipeline";
import { applyFeatureConfig } from "@/src/ui/configProvider";

const mocks = vi.hoisted(() => ({
	placeFeaturesByPriority: vi.fn<(items: unknown) => Promise<unknown>>(),
	reseedForNavigation: vi.fn<() => Promise<configuration>>()
}));

// Both are module-level statics the pipeline calls directly: the config reseed talks to the
// messaging bus and button placement walks the DOM, neither of which exists in this node runner.
// The store's own read/write seams stay real - only the bus round-trip is replaced.
vi.mock("@/src/features/buttonController/buttonPlacement", () => ({
	buttonPlacement: { placeFeaturesByPriority: mocks.placeFeaturesByPriority }
}));
vi.mock("@/src/ui/configProvider", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/src/ui/configProvider")>()),
	reseedForNavigation: mocks.reseedForNavigation
}));

/** Light-feature ids (defaults are `{ enabled }` plus optional extras) used as fake subjects. */
const BUTTON_LESS_ID = "automaticallyDisableAutoPlay" as const;
const OTHER_ID = "blockNumberKeySeeking" as const;
const SIGNATURE = "watch:abc123";

type FakeConfig = { enabled: boolean; pad?: string };

const makeFeature = (id: FeatureKeys): AnyFeatureBase =>
	({ defaults: { enabled: false }, id, schemaInput: {} }) as unknown as AnyFeatureBase;

/** Seeds the previous-config cache the pipeline snapshots at navigation start. */
const seedConfig = (id: FeatureKeys, config: FakeConfig): FakeConfig => {
	applyFeatureConfig(id, config);
	return config;
};

beforeEach(() => {
	vi.clearAllMocks();
});

type ColdOptions = {
	areDependenciesMet?: boolean;
	config: FakeConfig;
	features: AnyFeatureBase[];
	hasButtons?: boolean;
	isFeatureEnabled?: boolean;
};

const makeColdDeps = (options: ColdOptions) => {
	for (const feature of options.features) seedConfig(feature.id, options.config);
	return {
		areDependenciesMet: vi.fn(() => options.areDependenciesMet ?? true),
		ensureControlsRebindWatcher: vi.fn(),
		getFeatures: vi.fn(() => options.features),
		hasButtons: vi.fn(() => options.hasButtons ?? false),
		initFeature: vi.fn(() => Promise.resolve()),
		isFeatureEnabled: vi.fn(() => options.isFeatureEnabled ?? false),
		updateFeatureEnabledState: vi.fn(() => Promise.resolve())
	};
};

describe("runColdLoadEnablement", () => {
	test("runs initFeature strictly before enable for a feature the pass enables", async () => {
		const feature = makeFeature(BUTTON_LESS_ID);
		const config = { enabled: true };
		const deps = makeColdDeps({ config, features: [feature] });
		// Lifecycle order is recorded through the stubs themselves (no invocationCallOrder chains).
		const order: string[] = [];
		deps.initFeature.mockImplementation(() => {
			order.push("init");
			return Promise.resolve();
		});
		deps.updateFeatureEnabledState.mockImplementation(() => {
			order.push("enable");
			return Promise.resolve();
		});

		await runColdLoadEnablement(deps);

		expect(deps.ensureControlsRebindWatcher).toHaveBeenCalledTimes(1);
		expect(deps.initFeature).toHaveBeenCalledTimes(1);
		expect(deps.initFeature).toHaveBeenCalledWith(feature, config);
		expect(deps.updateFeatureEnabledState).toHaveBeenCalledTimes(1);
		expect(deps.updateFeatureEnabledState).toHaveBeenCalledWith(BUTTON_LESS_ID, true, config, {
			skipButtons: false
		});
		expect(order).toEqual(["init", "enable"]);
	});

	test("skips a feature that is already enabled", async () => {
		const feature = makeFeature(BUTTON_LESS_ID);
		const deps = makeColdDeps({
			config: { enabled: true },
			features: [feature],
			isFeatureEnabled: true
		});

		await runColdLoadEnablement(deps);

		expect(deps.ensureControlsRebindWatcher).toHaveBeenCalledTimes(1);
		expect(deps.initFeature).not.toHaveBeenCalled();
		expect(deps.updateFeatureEnabledState).not.toHaveBeenCalled();
		expect(mocks.placeFeaturesByPriority).not.toHaveBeenCalled();
	});

	test("skips a feature whose config is disabled", async () => {
		const feature = makeFeature(BUTTON_LESS_ID);
		const deps = makeColdDeps({ config: { enabled: false }, features: [feature] });

		await runColdLoadEnablement(deps);

		expect(deps.initFeature).not.toHaveBeenCalled();
		expect(deps.updateFeatureEnabledState).not.toHaveBeenCalled();
		expect(mocks.placeFeaturesByPriority).not.toHaveBeenCalled();
	});

	test("skips a feature whose page dependencies are not met", async () => {
		const feature = makeFeature(BUTTON_LESS_ID);
		const deps = makeColdDeps({
			areDependenciesMet: false,
			config: { enabled: true },
			features: [feature]
		});

		await runColdLoadEnablement(deps);

		expect(deps.initFeature).not.toHaveBeenCalled();
		expect(deps.updateFeatureEnabledState).not.toHaveBeenCalled();
		expect(mocks.placeFeaturesByPriority).not.toHaveBeenCalled();
	});

	test("places button features in one batch and enables them with skipButtons", async () => {
		const feature = makeFeature(BUTTON_LESS_ID);
		const config = { enabled: true };
		const deps = makeColdDeps({ config, features: [feature], hasButtons: true });

		await runColdLoadEnablement(deps);

		expect(mocks.placeFeaturesByPriority).toHaveBeenCalledTimes(1);
		expect(mocks.placeFeaturesByPriority).toHaveBeenCalledWith([
			{ buttons: [], canEnable: true, config, featureId: BUTTON_LESS_ID, priority: 0 }
		]);
		expect(deps.updateFeatureEnabledState).toHaveBeenCalledWith(BUTTON_LESS_ID, true, config, {
			skipButtons: true
		});
	});

	test("enables every qualifying feature when several are queued", async () => {
		const first = makeFeature(BUTTON_LESS_ID);
		const second = makeFeature(OTHER_ID);
		const config = { enabled: true };
		const deps = makeColdDeps({ config, features: [first, second] });

		await runColdLoadEnablement(deps);

		expect(deps.initFeature).toHaveBeenCalledTimes(2);
		expect(deps.updateFeatureEnabledState).toHaveBeenCalledTimes(2);
		expect(deps.initFeature).toHaveBeenNthCalledWith(1, first, config);
		expect(deps.initFeature).toHaveBeenNthCalledWith(2, second, config);
	});

	test("does no placement work when the work list is empty", async () => {
		const deps = makeColdDeps({ config: { enabled: true }, features: [] });

		await runColdLoadEnablement(deps);

		expect(deps.ensureControlsRebindWatcher).toHaveBeenCalledTimes(1);
		expect(mocks.placeFeaturesByPriority).not.toHaveBeenCalled();
		expect(deps.updateFeatureEnabledState).not.toHaveBeenCalled();
	});
});

type NavOptions = {
	areDependenciesMet?: boolean;
	configChanged: boolean;
	enabled: boolean;
	features: AnyFeatureBase[];
	isFeatureEnabled: boolean;
};

const makeNavDeps = (
	options: NavOptions
): { deps: NavigationPipelineDeps; next: FakeConfig; placementIds: FeatureKeys[] } => {
	const featureIds = options.features.map((feature) => feature.id);
	const previous: FakeConfig = { enabled: options.enabled, pad: "previous" };
	const next: FakeConfig = {
		enabled: options.enabled,
		pad: options.configChanged ? "next" : "previous"
	};
	for (const id of featureIds) seedConfig(id, previous);
	const configs: Record<string, FakeConfig> = {};
	for (const id of featureIds) configs[id] = next;
	mocks.reseedForNavigation.mockResolvedValue(configs as unknown as configuration);

	// Tracked outside `deps` so the placement pass can be counted per feature id.
	const placementIds: FeatureKeys[] = [];
	const verifyButtonPlacement = vi.fn((id: FeatureKeys) => {
		placementIds.push(id);
		return Promise.resolve([]);
	});
	const deps: NavigationPipelineDeps = {
		areDependenciesMet: vi.fn(() => options.areDependenciesMet ?? true),
		getFeatures: vi.fn(() => options.features),
		invalidateButtonCache: vi.fn(),
		isFeatureEnabled: vi.fn(() => options.isFeatureEnabled),
		navigateFeature: vi.fn(() => Promise.resolve()),
		signature: SIGNATURE,
		updateFeatureEnabledState: vi.fn(() => Promise.resolve()),
		verifyButtonPlacement
	};
	return { deps, next, placementIds };
};

type GridRow = {
	canEnable: boolean;
	configChanged: boolean;
	mode: "disable" | "enable" | "none";
	navigate: boolean;
	wasEnabled: boolean;
};

/** The pipeline's diff matrix: { canEnable, wasEnabled, configChanged } → expected calls. */
const GRID: GridRow[] = [
	{ canEnable: false, configChanged: false, mode: "none", navigate: false, wasEnabled: false },
	{ canEnable: false, configChanged: false, mode: "disable", navigate: false, wasEnabled: true },
	{ canEnable: false, configChanged: true, mode: "disable", navigate: false, wasEnabled: false },
	{ canEnable: false, configChanged: true, mode: "disable", navigate: false, wasEnabled: true },
	{ canEnable: true, configChanged: false, mode: "enable", navigate: true, wasEnabled: false },
	// Enabled + unchanged: no state write, but the navigation hook still runs.
	{ canEnable: true, configChanged: false, mode: "none", navigate: true, wasEnabled: true },
	{ canEnable: true, configChanged: true, mode: "enable", navigate: true, wasEnabled: false },
	{ canEnable: true, configChanged: true, mode: "enable", navigate: true, wasEnabled: true }
];

describe("runNavigationPipeline diff matrix", () => {
	test.each(GRID)(
		"canEnable=$canEnable wasEnabled=$wasEnabled configChanged=$configChanged → $mode",
		async (row) => {
			const feature = makeFeature(BUTTON_LESS_ID);
			const { deps, next } = makeNavDeps({
				configChanged: row.configChanged,
				enabled: row.canEnable,
				features: [feature],
				isFeatureEnabled: row.wasEnabled
			});

			await runNavigationPipeline(deps);

			expect(deps.invalidateButtonCache).toHaveBeenCalledTimes(1);

			if (row.mode === "none") {
				expect(deps.updateFeatureEnabledState).not.toHaveBeenCalled();
			} else if (row.mode === "enable") {
				// Enable path defers button placement to the one pass after onNavigate.
				expect(deps.updateFeatureEnabledState).toHaveBeenCalledTimes(1);
				expect(deps.updateFeatureEnabledState).toHaveBeenCalledWith(BUTTON_LESS_ID, true, next, {
					skipButtons: true
				});
			} else {
				// Disable path removes buttons itself and never navigates afterwards.
				expect(deps.updateFeatureEnabledState).toHaveBeenCalledTimes(1);
				expect(deps.updateFeatureEnabledState).toHaveBeenCalledWith(BUTTON_LESS_ID, false, next);
			}

			if (row.navigate) {
				expect(deps.navigateFeature).toHaveBeenCalledTimes(1);
				expect(deps.navigateFeature).toHaveBeenCalledWith(feature, next, SIGNATURE);
				expect(deps.verifyButtonPlacement).toHaveBeenCalledTimes(1);
				expect(deps.verifyButtonPlacement).toHaveBeenCalledWith(BUTTON_LESS_ID, next, true);
			} else {
				expect(deps.navigateFeature).not.toHaveBeenCalled();
				expect(deps.verifyButtonPlacement).not.toHaveBeenCalled();
			}
		}
	);

	test("treats an enabled feature with unmet page dependencies as a disable edge", async () => {
		const feature = makeFeature(BUTTON_LESS_ID);
		const { deps, next } = makeNavDeps({
			areDependenciesMet: false,
			configChanged: false,
			enabled: true,
			features: [feature],
			isFeatureEnabled: true
		});

		await runNavigationPipeline(deps);

		expect(deps.updateFeatureEnabledState).toHaveBeenCalledWith(BUTTON_LESS_ID, false, next);
		expect(deps.navigateFeature).not.toHaveBeenCalled();
		expect(deps.verifyButtonPlacement).not.toHaveBeenCalled();
	});

	test("runs exactly one placement pass per feature per navigation", async () => {
		const first = makeFeature(BUTTON_LESS_ID);
		const second = makeFeature(OTHER_ID);
		const { deps, placementIds } = makeNavDeps({
			configChanged: false,
			enabled: true,
			features: [first, second],
			isFeatureEnabled: false
		});

		await runNavigationPipeline(deps);

		expect(deps.invalidateButtonCache).toHaveBeenCalledTimes(1);
		expect(deps.updateFeatureEnabledState).toHaveBeenCalledTimes(2);
		expect(deps.navigateFeature).toHaveBeenCalledTimes(2);
		expect(deps.verifyButtonPlacement).toHaveBeenCalledTimes(2);
		expect(placementIds).toEqual([BUTTON_LESS_ID, OTHER_ID]);
	});
});
