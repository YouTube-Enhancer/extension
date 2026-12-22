import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { getDefaultConfiguration } from "@/src/utils/config/defaults";

import type { ConfigChange } from "./configProvider";

/**
 * `reconcileAfterPageLoaded` reads the fresh options over the message bus, which does not exist
 * in Node; tests hand it the snapshot to reconcile against instead.
 */
const mocks = vi.hoisted(() => ({
	waitForSpecificMessage: vi.fn()
}));

vi.mock("@/src/utils/messaging", () => ({
	waitForSpecificMessage: mocks.waitForSpecificMessage
}));

/**
 * The store keeps its snapshot, its per-feature cache and its listener set in module scope, so
 * every test re-imports a fresh instance. Without this a `seed` in one test would leave every
 * feature written for the next, and a listener left behind would observe a later test's writes.
 * Nothing needs draining after a test: the next `beforeEach` discards the instance and its
 * listeners together. The console spy is the one thing that outlives a test, so it is restored.
 */
let provider: typeof import("./configProvider");

/** Registers a listener and drops the handle: the next `beforeEach` discards the instance. */
const listen = (listener: (change: ConfigChange) => void): void => {
	provider.subscribe(listener);
};

beforeEach(async () => {
	vi.resetModules();
	provider = await import("./configProvider");
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe("configProvider subscribe", () => {
	test("reports a seed as one resync instead of one event per key", () => {
		const changes: ConfigChange[] = [];
		listen((change) => changes.push(change));

		const snapshot = getDefaultConfiguration();
		provider.seed(snapshot);

		// Every feature moves, one notification fires: a resync re-establishes state rather
		// than reporting N independent writes.
		expect(changes).toHaveLength(1);
		expect(changes[0]).toEqual({ snapshot, type: "resync" });
		expect(provider.getConfig("volumeBoost")).toEqual(snapshot.volumeBoost);
		expect(provider.getConfig("screenshotButton")).toEqual(snapshot.screenshotButton);
	});

	test("reports applyFeatureConfig as one feature change carrying id and config", () => {
		const changes: ConfigChange[] = [];
		listen((change) => changes.push(change));
		const { volumeBoost } = getDefaultConfiguration();

		provider.applyFeatureConfig("volumeBoost", volumeBoost);

		expect(changes).toEqual([{ config: volumeBoost, id: "volumeBoost", type: "feature" }]);
	});

	test("reports each core-slice setter as a core change naming its own slice", () => {
		const changes: ConfigChange[] = [];
		const openTypes: string[] = [];
		listen((change) => {
			changes.push(change);
			if (change.type !== "core" || change.slice !== "featureMenu") return;
			// Narrowing is part of the contract: `openType` exists only on the featureMenu
			// variant, so this line stops compiling if the union stops discriminating.
			openTypes.push(change.config.openType);
		});
		const { deepDarkCSS, featureMenu, onScreenDisplay } = getDefaultConfiguration();

		provider.setDeepDarkCSSConfig(deepDarkCSS);
		provider.setFeatureMenuConfig(featureMenu);
		provider.setOnScreenDisplayConfig(onScreenDisplay);

		expect(changes.map((change) => (change.type === "core" ? change.slice : change.type))).toEqual([
			"deepDarkCSS",
			"featureMenu",
			"onScreenDisplay"
		]);
		expect(openTypes).toEqual([featureMenu.openType]);
	});

	test("setCoreConfigs notifies only the slices it was handed", () => {
		const changes: ConfigChange[] = [];
		listen((change) => changes.push(change));
		const { featureMenu } = getDefaultConfiguration();

		provider.setCoreConfigs({ featureMenu });

		expect(changes).toEqual([{ config: featureMenu, slice: "featureMenu", type: "core" }]);
	});

	test("keeps notifying the listeners after one unsubscribes itself mid-emit", () => {
		const calls: string[] = [];
		let stopFirst: () => void = () => undefined;
		stopFirst = provider.subscribe(() => {
			calls.push("first");
			// The emit iterates a copy of the listener set, so removing ourselves here must
			// not skip the listener registered after us.
			stopFirst();
		});
		listen(() => calls.push("second"));
		const defaults = getDefaultConfiguration();

		provider.applyFeatureConfig("loopButton", defaults.loopButton);
		expect(calls).toEqual(["first", "second"]);

		// The first listener removed itself during that emit, so it misses this one; the
		// second is still registered and must see it.
		provider.applyFeatureConfig("miniPlayer", defaults.miniPlayer);
		expect(calls).toEqual(["first", "second", "second"]);
	});

	test("logs a throwing listener instead of letting it break the write", () => {
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
		const calls: string[] = [];
		listen(() => {
			throw new Error("listener exploded");
		});
		listen(() => calls.push("second"));
		const { loopButton } = getDefaultConfiguration();

		expect(() => provider.applyFeatureConfig("loopButton", loopButton)).not.toThrow();

		// A throw neither stops the remaining listeners nor undoes the write.
		expect(calls).toEqual(["second"]);
		expect(errorSpy).toHaveBeenCalledTimes(1);
		expect(provider.getConfig("loopButton")).toEqual(loopButton);
	});

	test("stops delivering after the returned unsubscribe runs", () => {
		const changes: ConfigChange[] = [];
		const unsubscribe = provider.subscribe((change) => changes.push(change));
		const defaults = getDefaultConfiguration();

		provider.applyFeatureConfig("volumeBoost", defaults.volumeBoost);
		unsubscribe();
		provider.applyFeatureConfig("miniPlayer", defaults.miniPlayer);

		expect(changes).toHaveLength(1);
	});
});

describe("configProvider reads", () => {
	test("getConfig answers undefined for a feature nothing has written", () => {
		expect(provider.getConfig("volumeBoost")).toBeUndefined();
	});

	test("getConfig returns what applyFeatureConfig wrote", () => {
		const { volumeBoost } = getDefaultConfiguration();

		provider.applyFeatureConfig("volumeBoost", volumeBoost);

		expect(provider.getConfig("volumeBoost")).toEqual(volumeBoost);
	});

	test("getConfigOr falls back for a feature nothing has written", () => {
		const { volumeBoost } = getDefaultConfiguration();

		expect(provider.getConfigOr("volumeBoost", volumeBoost)).toEqual(volumeBoost);
	});

	test("getConfigOr ignores the fallback once a value exists", () => {
		const defaults = getDefaultConfiguration();
		const stored = { ...defaults.automaticallyDisableAmbientMode, enabled: true };

		provider.applyFeatureConfig("automaticallyDisableAmbientMode", stored);

		expect(
			provider.getConfigOr(
				"automaticallyDisableAmbientMode",
				defaults.automaticallyDisableAmbientMode
			)
		).toEqual(stored);
	});
});

describe("configProvider reconcileAfterPageLoaded", () => {
	test("reconciles a feature whose config changed while the page was loading", async () => {
		const defaults = getDefaultConfiguration();
		const { volumeBoost: applied } = defaults;
		const fresh = { ...defaults.volumeBoost, enabled: true };
		provider.applyFeatureConfig("volumeBoost", applied);
		mocks.waitForSpecificMessage.mockResolvedValue({
			data: { options: { ...defaults, volumeBoost: fresh } }
		});
		const reconcile = vi.fn();

		await provider.reconcileAfterPageLoaded({
			getAll: () => [{ defaults: defaults.volumeBoost, id: "volumeBoost" }],
			reconcile
		});

		// The catch-up is the whole point: the cache held `applied` before the call, and the
		// fresh read moved past it, so the orchestrator must be asked to reconcile.
		expect(reconcile).toHaveBeenCalledTimes(1);
		expect(reconcile).toHaveBeenCalledWith("volumeBoost", fresh, true);
	});

	test("does not reconcile a feature the orchestrator already applied", async () => {
		const defaults = getDefaultConfiguration();
		const applied = { ...defaults.volumeBoost, enabled: true };
		provider.applyFeatureConfig("volumeBoost", applied);
		// Value-equal but not reference-equal: the no-op is by value, and it must survive the
		// seed that rewrites the cache with the fresh read's own objects.
		mocks.waitForSpecificMessage.mockResolvedValue({
			data: { options: { ...defaults, volumeBoost: { ...applied } } }
		});
		const reconcile = vi.fn();

		await provider.reconcileAfterPageLoaded({
			getAll: () => [{ defaults: defaults.volumeBoost, id: "volumeBoost" }],
			reconcile
		});

		expect(reconcile).not.toHaveBeenCalled();
	});

	test("reconciles only the changed feature when several were applied", async () => {
		const defaults = getDefaultConfiguration();
		const freshLoop = { ...defaults.loopButton, enabled: true };
		provider.applyFeatureConfig("volumeBoost", defaults.volumeBoost);
		provider.applyFeatureConfig("loopButton", defaults.loopButton);
		mocks.waitForSpecificMessage.mockResolvedValue({
			data: { options: { ...defaults, loopButton: freshLoop } }
		});
		const reconcile = vi.fn();

		await provider.reconcileAfterPageLoaded({
			getAll: () => [
				{ defaults: defaults.volumeBoost, id: "volumeBoost" },
				{ defaults: defaults.loopButton, id: "loopButton" }
			],
			reconcile
		});

		expect(reconcile).toHaveBeenCalledTimes(1);
		expect(reconcile).toHaveBeenCalledWith("loopButton", freshLoop, true);
	});
});
