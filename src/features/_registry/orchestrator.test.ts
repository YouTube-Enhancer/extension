import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { FeatureLifecycleManager } from "@/src/features/_registry/featureLifecycleManager";
import type { FeatureRegistry } from "@/src/features/_registry/featureRegistry";
import type { AnyFeatureBase, FeatureKeys } from "@/src/features/_registry/types";
import type { PlacementOutcome } from "@/src/features/buttonController/buttonPlacement";
import type { ButtonPlacement, configuration } from "@/src/types";

import { FeatureOrchestrator } from "@/src/features/_registry/featureOrchestrator";
import { applyFeatureConfig, getConfig } from "@/src/ui/configProvider";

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
		applyFeatureConfig(FEATURE_ID, captured);
		const { orchestrator } = makeHarness();
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValue([deferred()]);

		await orchestrator.verifyButtonPlacement(FEATURE_ID, captured, true);
		// A config change lands while the recheck is pending.
		applyFeatureConfig(FEATURE_ID, fresh);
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
		applyFeatureConfig(FEATURE_ID, previous);
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValue([]);

		await orchestrator.reconcileFeature(FEATURE_ID, makeConfig({ enabled: true }), true);

		expect(order).toEqual(["configChange"]);
		expect(mocks.placeFeatureButtons).toHaveBeenCalled();
	});

	test("enable edge runs configChange strictly before enable", async () => {
		const { orchestrator, order } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([]);

		await orchestrator.reconcileFeature(FEATURE_ID, makeConfig({ enabled: true }), true);

		expect(order).toEqual(["configChange", "enableFeature"]);
	});

	test("disable edge runs configChange strictly before disable", async () => {
		const { orchestrator, order } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValue([]);

		await orchestrator.reconcileFeature(FEATURE_ID, makeConfig({ enabled: false }), false);

		expect(order).toEqual(["configChange", "disableFeature"]);
	});
});

describe("updateFeatureEnabledState queue replay", () => {
	const previous = makeConfig({ enabled: true, placement: "feature_menu" });
	const inFlightConfig = makeConfig({ enabled: true, placement: "below_player" });
	const droppedConfig = makeConfig({ enabled: true, placement: "player_controls_left" });
	const queuedConfig = makeConfig({ enabled: true, placement: "player_controls_right" });

	/** Resolvable promise the in-flight update parks on, so later calls queue behind it. */
	const makeGate = () => {
		let release!: () => void;
		const wait = new Promise<void>((resolve) => {
			release = resolve;
		});
		return { release, wait };
	};

	test("a replayed request does not inherit skipButtons from the in-flight call or the dropped request", async () => {
		const { lifecycle, orchestrator } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		// Key-based spy (no unbound-method reference): one parked call holds the update in flight.
		vi.spyOn(lifecycle, "enableFeature").mockImplementationOnce(() => gate.wait);

		// The in-flight call skips its own button pass, so every placement call below is a replay's.
		const inFlight = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, inFlightConfig, {
			skipButtons: true
		});
		const dropped = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, droppedConfig, {
			skipButtons: true
		});
		const queued = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, queuedConfig);
		gate.release();
		await Promise.all([inFlight, dropped, queued]);

		// The replay carries the queued request's own (absent) options: it runs its button pass.
		expect(mocks.placeFeatureButtons).toHaveBeenCalledTimes(1);
		expect(mocks.placeFeatureButtons.mock.calls[0][0].config).toBe(queuedConfig);
	});

	test("a replayed request keeps its own skipButtons", async () => {
		const { lifecycle, orchestrator } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		vi.spyOn(lifecycle, "enableFeature").mockImplementationOnce(() => gate.wait);

		const inFlight = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, inFlightConfig);
		const queued = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, queuedConfig, {
			skipButtons: true
		});
		gate.release();
		await Promise.all([inFlight, queued]);

		// Only the in-flight call's own button pass ran; the replay skips its own.
		expect(mocks.placeFeatureButtons).toHaveBeenCalledTimes(1);
		expect(mocks.placeFeatureButtons.mock.calls[0][0].config).toBe(inFlightConfig);
	});

	test("two queued requests coalesce to one replay with the latest request's config", async () => {
		const { lifecycle, orchestrator } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		vi.spyOn(lifecycle, "enableFeature").mockImplementationOnce(() => gate.wait);

		const inFlight = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, inFlightConfig);
		const firstQueued = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, droppedConfig);
		const secondQueued = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, queuedConfig);
		gate.release();
		await Promise.all([inFlight, firstQueued, secondQueued]);

		// One button pass for the in-flight call plus exactly one replay, with the second
		// queued request's config (the first queued one is dropped entirely).
		expect(mocks.placeFeatureButtons).toHaveBeenCalledTimes(2);
		expect(mocks.placeFeatureButtons.mock.calls[1][0].config).toBe(queuedConfig);
	});

	test("a disable->enable pair queued behind an in-flight update replays both legs in order", async () => {
		const { lifecycle, orchestrator, order } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		// prevEnabled starts false, so the in-flight update takes the enable edge (parked here
		// while it holds the per-feature lock).
		vi.spyOn(lifecycle, "enableFeature").mockImplementationOnce(() => {
			order.push("enableFeature");
			return gate.wait;
		});

		const inFlight = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, inFlightConfig);
		// A feature re-requesting disable then enable while its own config-change work holds the
		// lock (the playlistLength shape): neither leg may be dropped by the other's queueing.
		const offConfig = makeConfig({ enabled: false });
		const onConfig = makeConfig({ enabled: true, placement: "player_controls_left" });
		const disable = orchestrator.updateFeatureEnabledState(FEATURE_ID, false, offConfig);
		const enable = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, onConfig);
		gate.release();
		await Promise.all([inFlight, disable, enable]);

		// Both lifecycle legs ran, in queue order: the disable the enable used to overwrite,
		// then the enable itself. Before the direction-preserving queue the replay resolved
		// "no change" and neither leg ran.
		expect(order).toEqual(["enableFeature", "disableFeature", "enableFeature"]);
	});

	test("same-direction double-queue still coalesces to one enable with the latest config", async () => {
		const { lifecycle, orchestrator, order } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		orchestrator.setFeatureEnabled(FEATURE_ID, true);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		// Park on the disable edge so the coalesced replay lands on a fresh enable edge.
		vi.spyOn(lifecycle, "disableFeature").mockImplementationOnce(() => {
			order.push("disableFeature");
			return gate.wait;
		});
		const enableFeature = vi.spyOn(lifecycle, "enableFeature");

		const inFlight = orchestrator.updateFeatureEnabledState(FEATURE_ID, false, inFlightConfig);
		const firstQueued = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, droppedConfig);
		const secondQueued = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, queuedConfig);
		gate.release();
		await Promise.all([inFlight, firstQueued, secondQueued]);

		// Same direction: still last-write-wins. One enable leg, and it replays the SECOND
		// request's config (an append instead of a replace would place a third pass with
		// droppedConfig first).
		expect(order).toEqual(["disableFeature", "enableFeature"]);
		expect(enableFeature).toHaveBeenCalledTimes(1);
		expect(mocks.placeFeatureButtons).toHaveBeenCalledTimes(2);
		expect(mocks.placeFeatureButtons.mock.calls[1][0].config).toBe(queuedConfig);
	});

	test("a config change queued with a disable->enable pair runs configChange first, then both legs in order", async () => {
		const { lifecycle, orchestrator, order } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		vi.spyOn(lifecycle, "enableFeature").mockImplementationOnce(() => {
			order.push("enableFeature");
			return gate.wait;
		});

		const configChangeConfig = makeConfig({ enabled: true, placement: "player_controls_left" });
		const offConfig = makeConfig({ enabled: false });
		const onConfig = makeConfig({ enabled: true, placement: "player_controls_right" });

		const inFlight = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, inFlightConfig);
		const configWrite = orchestrator.notifyConfigChange(FEATURE_ID, configChangeConfig);
		const disable = orchestrator.updateFeatureEnabledState(FEATURE_ID, false, offConfig);
		const enable = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, onConfig);
		gate.release();
		await Promise.all([inFlight, configWrite, disable, enable]);

		// Config-first ordering holds: the queued configChange replays before the update array
		// it was recorded with, and the two cross-direction updates keep their queue order.
		expect(order).toEqual(["enableFeature", "configChange", "disableFeature", "enableFeature"]);
		expect(mocks.placeFeatureButtons.mock.calls.map((call) => call[0].config)).toEqual([
			inFlightConfig,
			configChangeConfig,
			offConfig,
			onConfig
		]);
	});
});

describe("notifyConfigChange serialization", () => {
	const previous = makeConfig({ enabled: true, placement: "feature_menu" });
	const inFlightConfig = makeConfig({ enabled: true, placement: "below_player" });
	const queuedConfig = makeConfig({ enabled: true, placement: "player_controls_right" });
	/** A real feature id the single-feature harness does not know, for the per-feature lock test. */
	const OTHER_ID: FeatureKeys = "maximizePlayerButton";

	/** Resolvable promise the in-flight update parks on, so later calls queue behind it. */
	const makeGate = () => {
		let release!: () => void;
		const wait = new Promise<void>((resolve) => {
			release = resolve;
		});
		return { release, wait };
	};

	test("a config write queued behind an in-flight update runs configChange after that update completes", async () => {
		const { lifecycle, orchestrator, order } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		// Park the update inside its enable edge; the pushing stub keeps the order readable.
		vi.spyOn(lifecycle, "enableFeature").mockImplementationOnce(() => {
			order.push("enableFeature");
			return gate.wait;
		});

		const inFlight = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, inFlightConfig);
		const configWrite = orchestrator.notifyConfigChange(FEATURE_ID, queuedConfig);
		gate.release();
		await Promise.all([inFlight, configWrite]);

		// Serialized: configChange runs from the update's finally, after the update's own
		// lifecycle, not interleaved with it (the old unlocked path ran it during the gate).
		expect(order).toEqual(["enableFeature", "configChange"]);
		expect(mocks.placeFeatureButtons.mock.calls.map((call) => call[0].config)).toEqual([
			inFlightConfig,
			queuedConfig
		]);
	});

	test("a config write for one feature completes while a different feature's update is in flight", async () => {
		const featureA = makeFeature();
		const featureB = { ...makeFeature(), id: OTHER_ID } as unknown as AnyFeatureBase;
		const order: string[] = [];
		const lifecycle = makeLifecycle(order);
		const registry = {
			getAll: () => [featureA, featureB],
			getFeature: (id: FeatureKeys) =>
				id === featureA.id ? featureA : id === featureB.id ? featureB : undefined,
			hasButtons: () => true
		} as unknown as FeatureRegistry;
		const orchestrator = new FeatureOrchestrator(registry, lifecycle);
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		vi.spyOn(lifecycle, "enableFeature").mockImplementationOnce(() => gate.wait);

		const inFlightA = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, inFlightConfig);
		// The lock is per-feature: this must run its lifecycle and placement while A's update is
		// still parked. A shared lock would queue it instead, and nothing would place B's
		// buttons before the gate opens.
		await orchestrator.notifyConfigChange(OTHER_ID, makeConfig({ enabled: true }));
		expect(mocks.placeFeatureButtons).toHaveBeenCalledWith(
			expect.objectContaining({ featureId: OTHER_ID })
		);
		expect(order).toEqual(["configChange"]);

		gate.release();
		await inFlightA;
	});

	test("the store write lands at notifyConfigChange entry even while the lifecycle work is queued", async () => {
		const { lifecycle, orchestrator, order } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		vi.spyOn(lifecycle, "enableFeature").mockImplementationOnce(() => gate.wait);

		const inFlight = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, inFlightConfig);
		const configWrite = orchestrator.notifyConfigChange(FEATURE_ID, queuedConfig);

		// The write is synchronous at entry: observable right after the call returns, while the
		// lifecycle work is still queued behind the parked update (nothing has run yet).
		expect(getConfig(FEATURE_ID)).toBe(queuedConfig);
		expect(order).toEqual([]);

		gate.release();
		await Promise.all([inFlight, configWrite]);

		expect(order).toEqual(["configChange"]);
		expect(getConfig(FEATURE_ID)).toBe(queuedConfig);
	});

	test("a reconcile queued behind an in-flight update keeps both its config change and its update", async () => {
		const { lifecycle, orchestrator, order } = makeHarness();
		applyFeatureConfig(FEATURE_ID, previous);
		mocks.placeFeatureButtons.mockResolvedValue([landed()]);
		const gate = makeGate();
		vi.spyOn(lifecycle, "enableFeature").mockImplementationOnce(() => {
			order.push("enableFeature");
			return gate.wait;
		});

		const inFlight = orchestrator.updateFeatureEnabledState(FEATURE_ID, true, inFlightConfig);
		const reconcile = orchestrator.reconcileFeature(FEATURE_ID, queuedConfig, true);
		gate.release();
		await Promise.all([inFlight, reconcile]);

		// Both queued ops run: the update op queued second must not drop the config-change op
		// queued first (a single op slot per record would), and configChange stays strictly
		// before the enable edge reconcile's contract pins.
		expect(order).toEqual(["enableFeature", "configChange"]);
		expect(mocks.placeFeatureButtons.mock.calls.map((call) => call[0].config)).toEqual([
			inFlightConfig,
			queuedConfig,
			queuedConfig
		]);
	});
});
