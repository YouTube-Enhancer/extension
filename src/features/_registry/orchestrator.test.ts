import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { FeatureLifecycleManager } from "@/src/features/_registry/featureLifecycleManager";
import type { FeatureRegistry } from "@/src/features/_registry/featureRegistry";
import type { AnyFeatureBase, FeatureKeys } from "@/src/features/_registry/types";
import type { PlacementOutcome } from "@/src/features/buttonController/buttonPlacement";
import type { ButtonPlacement, configuration } from "@/src/types";

import { featureConfigManager } from "@/src/features/_registry/featureConfigManager";
import { FeatureOrchestrator } from "@/src/features/_registry/featureOrchestrator";

type PlaceInput = {
	buttons: unknown[];
	canEnable: boolean;
	config: configuration[FeatureKeys];
	featureId: FeatureKeys;
};

const mocks = vi.hoisted(() => ({
	placeFeatureButtons: vi.fn<(input: PlaceInput) => Promise<PlacementOutcome[]>>()
}));

// Placement walks the DOM, which this node runner has none of. Only the placement pass itself is
// replaced; `placementNeedsRecheck` - the predicate the recheck decision runs on - stays the real
// export, so the scheduling pins below exercise the shipped semantics.
vi.mock("@/src/features/buttonController/buttonPlacement", async (importOriginal) => {
	const actual =
		await importOriginal<typeof import("@/src/features/buttonController/buttonPlacement")>();
	return {
		...actual,
		buttonPlacement: {
			...actual.buttonPlacement,
			invalidateCache: vi.fn(),
			placeFeatureButtons: mocks.placeFeatureButtons
		}
	};
});

const FEATURE_ID = "loopButton" as const;

type LoopConfig = configuration[typeof FEATURE_ID];

const makeConfig = (button: { enabled: boolean; placement?: ButtonPlacement }): LoopConfig =>
	({ button }) as unknown as LoopConfig;

const deferred = (): PlacementOutcome => ({ detail: "deferred", landed: false, name: FEATURE_ID });

const landed = (): PlacementOutcome => ({ detail: "landed", landed: true, name: FEATURE_ID });

const makeFeature = (): AnyFeatureBase =>
	({
		buttons: [{ add: vi.fn(() => Promise.resolve()), name: FEATURE_ID }],
		defaults: makeConfig({ enabled: true }),
		id: FEATURE_ID,
		schemaInput: {}
	}) as unknown as AnyFeatureBase;

const makeRegistry = (feature: AnyFeatureBase): FeatureRegistry =>
	({
		getAll: () => [feature],
		getFeature: (id: FeatureKeys) => (id === feature.id ? feature : undefined),
		hasButtons: () => true
	}) as unknown as FeatureRegistry;

/** Lifecycle stubs record into `order` so the reconcile pins read as a single expected sequence. */
const makeLifecycle = (order: string[]): FeatureLifecycleManager =>
	({
		configChange: vi.fn(() => {
			order.push("configChange");
			return Promise.resolve();
		}),
		disableFeature: vi.fn(() => {
			order.push("disableFeature");
			return Promise.resolve();
		}),
		enableFeature: vi.fn(() => {
			order.push("enableFeature");
			return Promise.resolve();
		}),
		initFeature: vi.fn(() => Promise.resolve()),
		navigateFeature: vi.fn(() => Promise.resolve())
	}) as unknown as FeatureLifecycleManager;

const makeHarness = () => {
	const feature = makeFeature();
	const order: string[] = [];
	const lifecycle = makeLifecycle(order);
	const registry = makeRegistry(feature);
	const orchestrator = new FeatureOrchestrator(registry, lifecycle);
	return { feature, lifecycle, orchestrator, order };
};

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["clearTimeout", "setTimeout"] });
	mocks.placeFeatureButtons.mockReset();
});

afterEach(() => {
	vi.useRealTimers();
});

describe("applyButtonPlacement recheck scheduling", () => {
	test("arms the 3s recheck when outcomes are deferred and canEnable", async () => {
		const { orchestrator } = makeHarness();
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValue([deferred()]);

		const outcomes = await orchestrator.verifyButtonPlacement(
			FEATURE_ID,
			makeConfig({ enabled: true }),
			true
		);

		expect(outcomes).toEqual([deferred()]);
		expect(vi.getTimerCount()).toBe(1);
		await vi.advanceTimersByTimeAsync(3000);
		expect(mocks.placeFeatureButtons).toHaveBeenCalledTimes(2);
	});

	test("cancels an armed recheck once a later pass needs none", async () => {
		const { orchestrator } = makeHarness();
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValueOnce([deferred()]).mockResolvedValue([landed()]);

		await orchestrator.verifyButtonPlacement(FEATURE_ID, makeConfig({ enabled: true }), true);
		expect(vi.getTimerCount()).toBe(1);

		await orchestrator.verifyButtonPlacement(FEATURE_ID, makeConfig({ enabled: true }), true);
		expect(vi.getTimerCount()).toBe(0);

		await vi.advanceTimersByTimeAsync(3000);
		expect(mocks.placeFeatureButtons).toHaveBeenCalledTimes(2);
	});

	test("never arms a recheck when canEnable is false", async () => {
		const { orchestrator } = makeHarness();
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValue([deferred()]);

		await orchestrator.verifyButtonPlacement(FEATURE_ID, makeConfig({ enabled: true }), false);

		expect(vi.getTimerCount()).toBe(0);
		await vi.advanceTimersByTimeAsync(3000);
		expect(mocks.placeFeatureButtons).toHaveBeenCalledTimes(1);
	});

	test("the recheck re-reads config when it fires instead of reusing the captured one", async () => {
		const captured = makeConfig({ enabled: true, placement: "feature_menu" });
		const fresh = makeConfig({ enabled: true, placement: "below_player" });
		featureConfigManager.setLast(FEATURE_ID, captured);
		const { orchestrator } = makeHarness();
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValue([deferred()]);

		await orchestrator.verifyButtonPlacement(FEATURE_ID, captured, true);
		// A config change lands while the recheck is pending.
		featureConfigManager.setLast(FEATURE_ID, fresh);
		await vi.advanceTimersByTimeAsync(3000);

		expect(mocks.placeFeatureButtons).toHaveBeenCalledTimes(2);
		expect(mocks.placeFeatureButtons.mock.calls[0][0].config).toBe(captured);
		expect(mocks.placeFeatureButtons.mock.calls[1][0].config).toBe(fresh);
	});
});

describe("reconcileFeature ordering", () => {
	const previous = makeConfig({ enabled: true, placement: "feature_menu" });

	test("config change on an already-enabled feature runs configChange with no enable edge", async () => {
		const { orchestrator, order } = makeHarness();
		featureConfigManager.setLast(FEATURE_ID, previous);
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValue([]);

		await orchestrator.reconcileFeature(FEATURE_ID, makeConfig({ enabled: true }), true);

		expect(order).toEqual(["configChange"]);
		expect(mocks.placeFeatureButtons).toHaveBeenCalled();
	});

	test("enable edge runs configChange strictly before enable", async () => {
		const { orchestrator, order } = makeHarness();
		featureConfigManager.setLast(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([]);

		await orchestrator.reconcileFeature(FEATURE_ID, makeConfig({ enabled: true }), true);

		expect(order).toEqual(["configChange", "enableFeature"]);
	});

	test("disable edge runs configChange strictly before disable", async () => {
		const { orchestrator, order } = makeHarness();
		featureConfigManager.setLast(FEATURE_ID, previous);
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValue([]);

		await orchestrator.reconcileFeature(FEATURE_ID, makeConfig({ enabled: false }), false);

		expect(order).toEqual(["configChange", "disableFeature"]);
	});
});
