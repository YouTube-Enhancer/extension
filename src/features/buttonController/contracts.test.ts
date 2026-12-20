import { afterEach, describe, expect, test, vi } from "vitest";

import type { FeatureLifecycleManager } from "@/src/features/_registry/featureLifecycleManager";
import type { FeatureRegistry } from "@/src/features/_registry/featureRegistry";
import type {
	AnyFeatureBase,
	FeatureButton,
	FeatureKeys,
	ShouldRenderGateKind
} from "@/src/features/_registry/types";
import type { ButtonPlacement, configuration } from "@/src/types";

import { metadataRegistry } from "@/src/features/_registry/featureMetadataRegistry";
import { FeatureOrchestrator } from "@/src/features/_registry/featureOrchestrator";
import { getFeatureButton, removeButton } from "@/src/features/buttonController/ButtonController";
import {
	buttonPlacement,
	placementNeedsRecheck,
	type PriorityPlacementItem
} from "@/src/features/buttonController/buttonPlacement";
import {
	isTrackedButtonLanded,
	setTrackedButtonEnabled,
	setTrackedButtonInitialized,
	setTrackedButtonPlacement,
	trackButton,
	untrackButton
} from "@/src/features/buttonController/buttonPlacementState";
import { metadata as volumeBoostMetadata } from "@/src/features/volumeBoost/index.metadata";

const mocks = vi.hoisted(() => ({
	enableFeatureMenuButton: vi.fn(() => Promise.resolve()),
	removeTooltip: vi.fn()
}));

// `removeButton`'s tooltip teardown is the contract under test, so the spy sits on the teardown
// seam; the real module would only reach for `document.getElementById`, which the fake below answers.
vi.mock("@/src/utils/dom/tooltip", () => ({
	createTooltip: vi.fn(),
	removeTooltip: mocks.removeTooltip
}));

// Menu readiness is the head of the full pass (`ensureReadiness`): the fast path returns before
// it, so this spy is what makes "the pass was skipped" observable instead of inferable. The rest
// of the module stays real because `removeButton` routes feature-menu removals through it.
vi.mock("@/src/features/buttonController/featureMenu", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/src/features/buttonController/featureMenu")>()),
	enableFeatureMenuButton: mocks.enableFeatureMenuButton
}));

/**
 * Node has no DOM. The fake document answers per selector/id so a test can decide whether a placement
 * target or a button is present - the two DOM reads `placeOneButton`'s outcome decision turns on.
 */
const domAnswers = {
	getElementById: new Map<string, unknown>(),
	querySelector: new Map<string, unknown>(),
	querySelectorAll: new Map<string, unknown[]>()
};

Object.defineProperty(globalThis, "document", {
	configurable: true,
	value: {
		body: {},
		getElementById: (id: string) => domAnswers.getElementById.get(id) ?? null,
		querySelector: (selector: string) => domAnswers.querySelector.get(selector) ?? null,
		querySelectorAll: (selector: string) => domAnswers.querySelectorAll.get(selector) ?? [],
		removeEventListener: () => {}
	}
});

// `enableFeatureMenuButton` returns before touching anything else on a non-watch page, so a non-watch
// href is what keeps menu readiness a no-op inside `placeFeatureButtons`.
Object.defineProperty(globalThis, "window", {
	configurable: true,
	value: {
		addEventListener: () => {},
		location: { href: "https://www.youtube.com/" },
		removeEventListener: () => {}
	}
});

/** `loopButton` is a real button feature; its metadata declares `button.path === "button"`. */
const FEATURE_ID = "loopButton" as const;
const BUTTON_ID = "#yte-feature-loopButton-button";
/** `getPlacementRoot("below_player")` resolves through this id, so it doubles as the placement answer. */
const CONTAINER_ID = "yte-button-container";

type LoopConfig = configuration[typeof FEATURE_ID];

/** The config slice `resolveButtonConfig` hands back; omit `placement` to leave it unresolved. */
const makeConfig = (button: { enabled: boolean; placement?: ButtonPlacement }): LoopConfig =>
	({ button }) as unknown as LoopConfig;

/** Matches {@link makeConfig}'s `below_player` slice: the placement the fast-path seeds below. */
const belowPlayerConfig = (): LoopConfig =>
	makeConfig({ enabled: true, placement: "below_player" });

const makeButton = (): FeatureButton<typeof FEATURE_ID> => ({
	add: vi.fn(() => Promise.resolve()),
	name: FEATURE_ID
});

/**
 * Seeds the tracked entry `placeOneButton` reads as "already landed". `setTrackedButton*` only write
 * an existing entry, so the entry has to come from the state module's own `trackButton` first.
 */
const seedLandedState = (): void => {
	trackButton(
		FEATURE_ID,
		"feature_menu",
		"same",
		"label",
		{} as SVGSVGElement,
		() => {},
		false,
		false,
		"feature_menu"
	);
	setTrackedButtonEnabled(FEATURE_ID, true);
	setTrackedButtonInitialized(FEATURE_ID, true);
};

/**
 * Puts the button in the fake DOM for the `below_player` placement, the way a real `add` leaves it:
 * the placement-root answer `checkIfFeatureButtonExists` probes, the document answers `getFeatureButton`
 * and `removeButton` read, and a `remove()` that empties all three so a pass that takes the button down
 * is observable as gone rather than only as a changed outcome.
 */
const seedLandedDom = (): void => {
	const element = {
		remove: () => {
			domAnswers.getElementById.delete(CONTAINER_ID);
			domAnswers.querySelectorAll.delete(BUTTON_ID);
			domAnswers.querySelector.delete(BUTTON_ID);
		}
	};
	domAnswers.getElementById.set(CONTAINER_ID, {
		querySelectorAll: () => domAnswers.querySelectorAll.get(BUTTON_ID) ?? []
	});
	domAnswers.querySelectorAll.set(BUTTON_ID, [element]);
	domAnswers.querySelector.set(BUTTON_ID, element);
};

/**
 * The state only `shouldRender` can turn: tracked, configured and present, so every fast-path check
 * passes and the gate is the single thing a pass can disagree on. `trackButton` seeds only the static
 * placement field, so the read-back one a real pass writes has to be seeded too.
 */
const seedFullyLandedState = (): void => {
	seedLandedState();
	setTrackedButtonPlacement(FEATURE_ID, "below_player");
	seedLandedDom();
};

/**
 * A button whose `shouldRender` reads a mutable flag, so a test flips the gate between passes the way
 * a settings toggle does. Its `add` re-seeds DOM *and* tracked state because a real `add` ends in
 * `trackButton`, which is what re-creates the entry the default `remove` untracked.
 */
const makeGatedButton = (gate: { render: boolean }): FeatureButton<typeof FEATURE_ID> => ({
	add: vi.fn(() => {
		seedLandedDom();
		trackButton(
			FEATURE_ID,
			"below_player",
			"same",
			"label",
			{} as SVGSVGElement,
			() => {},
			false,
			false,
			"below_player"
		);
		setTrackedButtonEnabled(FEATURE_ID, true);
		setTrackedButtonInitialized(FEATURE_ID, true);
		return Promise.resolve();
	}),
	name: FEATURE_ID,
	shouldRender: vi.fn(() => gate.render)
});

/**
 * loopButton's shipped metadata, captured before any test seeds over it. The gate kind placement
 * reads lives on feature metadata (`shouldRenderGateKind`, declared in each gated feature's own
 * index.metadata.ts), so a test that needs a specific kind declares it the same way the product
 * does - through the registry placement reads - and the restore keeps a seed from leaking into
 * another test's pass.
 */
const originalMetadata = metadataRegistry.get(FEATURE_ID);
if (!originalMetadata) throw new Error("loopButton metadata is not registered");

const declareGateKind = (shouldRenderGateKind: ShouldRenderGateKind): void => {
	metadataRegistry.register({ ...originalMetadata, shouldRenderGateKind });
};

afterEach(() => {
	untrackButton(FEATURE_ID);
	untrackButton("volumeBoostButton");
	domAnswers.getElementById.clear();
	domAnswers.querySelector.clear();
	domAnswers.querySelectorAll.clear();
	metadataRegistry.register(originalMetadata);
	mocks.enableFeatureMenuButton.mockClear();
	mocks.removeTooltip.mockClear();
	vi.useRealTimers();
});

describe("removeButton tooltip contract", () => {
	test("removes the button elements and tears down the yte-feature tooltip id", () => {
		const removals: string[] = [];
		domAnswers.querySelectorAll.set(BUTTON_ID, [{ remove: () => removals.push("button") }]);

		removeButton(FEATURE_ID, "below_player");

		expect(removals).toEqual(["button"]);
		expect(mocks.removeTooltip).toHaveBeenCalledTimes(1);
		expect(mocks.removeTooltip).toHaveBeenCalledWith("yte-feature-loopButton-tooltip");
	});

	test("never touches the tooltip for a feature-menu placement", () => {
		removeButton(FEATURE_ID, "feature_menu");

		expect(mocks.removeTooltip).not.toHaveBeenCalled();
	});
});

describe("placeOneButton outcome mapping", () => {
	test("an inactive button maps to removed and never asks for an add", async () => {
		const button = makeButton();

		const outcomes = await buttonPlacement.placeFeatureButtons({
			buttons: [button],
			canEnable: false,
			config: makeConfig({ enabled: true, placement: "below_player" }),
			featureId: FEATURE_ID
		});

		expect(outcomes).toEqual([{ detail: "removed", landed: false, name: FEATURE_ID }]);
		expect(button.add).not.toHaveBeenCalled();
	});

	test("an active button whose placement target is missing maps to deferred", async () => {
		const button = makeButton();

		const outcomes = await buttonPlacement.placeFeatureButtons({
			buttons: [button],
			canEnable: true,
			config: makeConfig({ enabled: true, placement: "below_player" }),
			featureId: FEATURE_ID
		});

		// The add still runs; the missing button in the DOM is what makes the outcome deferred.
		expect(button.add).toHaveBeenCalledTimes(1);
		expect(outcomes).toEqual([{ detail: "deferred", landed: false, name: FEATURE_ID }]);
	});

	test("an active button that is present in the DOM maps to landed", async () => {
		domAnswers.querySelector.set(BUTTON_ID, { id: "yte-feature-loopButton-button" });
		const button = makeButton();

		const outcomes = await buttonPlacement.placeFeatureButtons({
			buttons: [button],
			canEnable: true,
			config: makeConfig({ enabled: true, placement: "below_player" }),
			featureId: FEATURE_ID
		});

		expect(outcomes).toEqual([{ detail: "landed", landed: true, name: FEATURE_ID }]);
	});

	test("an already-tracked button with no placement change maps to unchanged", async () => {
		seedLandedState();
		domAnswers.querySelector.set(BUTTON_ID, { id: "yte-feature-loopButton-button" });
		const button = makeButton();

		const outcomes = await buttonPlacement.placeFeatureButtons({
			buttons: [button],
			canEnable: true,
			config: makeConfig({ enabled: true }),
			featureId: FEATURE_ID
		});

		expect(outcomes).toEqual([{ detail: "unchanged", landed: true, name: FEATURE_ID }]);
	});
});

/**
 * The gate `allButtonsUnchanged` used to ignore: a landed button whose `shouldRender` flips false
 * (volumeBoost.mode leaving per_video, for one) matches every other fast-path check, so the pass
 * short-circuited and the button stayed on the page forever. These pin both sides of the fix -
 * the flip flows through the pass, and a stable gate still does not.
 */
describe("shouldRender gating the placement pass", () => {
	const place = (
		button: FeatureButton<typeof FEATURE_ID>,
		config: LoopConfig = belowPlayerConfig()
	) =>
		buttonPlacement.placeFeatureButtons({
			buttons: [button],
			canEnable: true,
			config,
			featureId: FEATURE_ID
		});

	test("a landed button whose shouldRender flips false is removed by the pass", async () => {
		// volumeBoost's shape: the gate is config-driven (its metadata declares `config`), so a
		// setting that flips the gate off after the button landed ends terminal `removed` - the
		// config write that flips it back re-runs placement itself.
		declareGateKind("config");
		seedFullyLandedState();
		const gate = { render: true };
		const button = makeGatedButton(gate);

		// With the gate open the fast path takes it: nothing to do, readiness untouched.
		expect(await place(button)).toEqual([{ detail: "unchanged", landed: true, name: FEATURE_ID }]);
		expect(mocks.enableFeatureMenuButton).not.toHaveBeenCalled();

		gate.render = false;
		const outcomes = await place(button);

		// The flip broke the short-circuit, so the pass ran and took the button down.
		expect(mocks.enableFeatureMenuButton).toHaveBeenCalledTimes(1);
		expect(outcomes).toEqual([{ detail: "removed", landed: false, name: FEATURE_ID }]);
		expect(button.add).not.toHaveBeenCalled();
		expect(mocks.removeTooltip).toHaveBeenCalledTimes(1);
		expect(getFeatureButton(FEATURE_ID)).toBeNull();
		expect(isTrackedButtonLanded(FEATURE_ID)).toBe(false);
	});

	test("a button whose shouldRender flips back to true is re-added by the pass", async () => {
		// Config gate again: the flip-off was terminal `removed`, and the config write that opens
		// the gate re-runs placement, which is what re-adds the button below.
		declareGateKind("config");
		seedFullyLandedState();
		const gate = { render: false };
		const button = makeGatedButton(gate);

		// Same starting point as the flip-off: landed, then gated out.
		expect(await place(button)).toEqual([{ detail: "removed", landed: false, name: FEATURE_ID }]);
		expect(getFeatureButton(FEATURE_ID)).toBeNull();

		gate.render = true;
		const outcomes = await place(button);

		expect(outcomes).toEqual([{ detail: "landed", landed: true, name: FEATURE_ID }]);
		expect(button.add).toHaveBeenCalledTimes(1);
		expect(getFeatureButton(FEATURE_ID)).not.toBeNull();
		expect(isTrackedButtonLanded(FEATURE_ID)).toBe(true);
	});

	test("the unchanged fast path still short-circuits while shouldRender is stable", async () => {
		seedFullyLandedState();
		const gate = { render: true };
		const button = makeGatedButton(gate);

		const outcomes = await place(button);

		// `unchanged` is the fast path's own answer: the full pass over a button with a resolved
		// placement reports `landed`, and it would have touched menu readiness first.
		expect(outcomes).toEqual([{ detail: "unchanged", landed: true, name: FEATURE_ID }]);
		expect(mocks.enableFeatureMenuButton).not.toHaveBeenCalled();
		expect(button.add).not.toHaveBeenCalled();
		// ...and the short-circuit is only safe because it still asks the gate.
		expect(button.shouldRender).toHaveBeenCalledTimes(1);
	});

	test("a button without shouldRender keeps both its paths", async () => {
		seedFullyLandedState();
		const button = makeButton();

		// Nothing tracks a gate on this button, so the fast path still applies.
		expect(await place(button)).toEqual([{ detail: "unchanged", landed: true, name: FEATURE_ID }]);
		expect(mocks.enableFeatureMenuButton).not.toHaveBeenCalled();

		// Something the fast path does track changed - a re-render took the button out of the DOM.
		domAnswers.getElementById.delete(CONTAINER_ID);
		domAnswers.querySelectorAll.delete(BUTTON_ID);
		domAnswers.querySelector.delete(BUTTON_ID);

		const outcomes = await place(button);

		expect(mocks.enableFeatureMenuButton).toHaveBeenCalledTimes(1);
		expect(button.add).toHaveBeenCalledTimes(1);
		expect(outcomes).toEqual([{ detail: "deferred", landed: false, name: FEATURE_ID }]);
	});

	test("a button that never landed still defers while shouldRender is false", async () => {
		// No tracked state, no DOM: openTranscriptButton's case, where the condition can become
		// true later with no config change. That outcome has to stay deferred for the 3s recheck.
		// Deliberately no gate kind declared: an undeclared gate defaults to `environment`, so a
		// gated button can never lose its repair path by the declaration being omitted.
		const gate = { render: false };
		const button = makeGatedButton(gate);

		const outcomes = await place(button);

		expect(outcomes).toEqual([{ detail: "deferred", landed: false, name: FEATURE_ID }]);
		expect(button.add).not.toHaveBeenCalled();
		expect(mocks.enableFeatureMenuButton).toHaveBeenCalledTimes(1);
	});

	test("placeFeaturesByPriority runs the pass instead of short-circuiting the flip", async () => {
		declareGateKind("config");
		seedFullyLandedState();
		const gate = { render: false };
		const button = makeGatedButton(gate);
		const items: PriorityPlacementItem[] = [
			{
				// `placeFeaturesByPriority` is not generic over the feature: it takes the
				// registry-wide button element type, the way the navigation pipeline hands
				// buttons over (`FeatureButton<FeatureKeys>[]`).
				buttons: [button] as FeatureButton[],
				canEnable: true,
				config: belowPlayerConfig(),
				featureId: FEATURE_ID
			}
		];

		const results = await buttonPlacement.placeFeaturesByPriority(items);

		// The batch has its own short-circuit (`needsWork` + the per-item check); both read the
		// same predicate, so the flip has to break them too.
		expect(results.get(FEATURE_ID)).toEqual([
			{ detail: "removed", landed: false, name: FEATURE_ID }
		]);
		expect(mocks.enableFeatureMenuButton).toHaveBeenCalledTimes(1);
		expect(getFeatureButton(FEATURE_ID)).toBeNull();
	});

	/**
	 * Decision 1: openTranscriptButton's gate is DOM-driven - YouTube's transcript section can
	 * leave the page after the button landed, and renders after the pass when it hasn't. The
	 * environment kind must therefore keep the deferred recheck in the *landed* case too: a
	 * terminal outcome there would strand the landed button until the next config change or
	 * navigation (the flake path where the button is attached but its own target is missing).
	 */
	test("a landed button whose environment gate flips false keeps the recheck and re-lands when the DOM returns", async () => {
		declareGateKind("environment");
		seedFullyLandedState();
		const gate = { render: true };
		const button = makeGatedButton(gate);

		expect(await place(button)).toEqual([{ detail: "unchanged", landed: true, name: FEATURE_ID }]);

		// The transcript section leaves the DOM while the button is still landed.
		gate.render = false;
		const gatedOut = await place(button);

		expect(gatedOut).toEqual([{ detail: "deferred", landed: false, name: FEATURE_ID }]);
		// The observable the orchestrator schedules on: the recheck stays armed, so the repair
		// path survives a landed button losing its condition.
		expect(placementNeedsRecheck(gatedOut)).toBe(true);
		expect(getFeatureButton(FEATURE_ID)).toBeNull();
		expect(isTrackedButtonLanded(FEATURE_ID)).toBe(false);

		// The section renders again: the next normal placement pass re-lands the button.
		gate.render = true;
		const reLanded = await place(button);

		expect(reLanded).toEqual([{ detail: "landed", landed: true, name: FEATURE_ID }]);
		expect(button.add).toHaveBeenCalledTimes(1);
		expect(getFeatureButton(FEATURE_ID)).not.toBeNull();
		expect(isTrackedButtonLanded(FEATURE_ID)).toBe(true);
	});

	/**
	 * Decision 2 (report finding 4): volumeBoost's shipped default is `mode: "global"`, so with
	 * the feature enabled its gate (`mode === "per_video"`) is false from the first pass and the
	 * button never lands. That gate is config-driven - only a settings write can flip it, and
	 * every settings write re-runs placement itself - so a deferred recheck would re-derive the
	 * same terminal answer every 3s forever. The pass runs twice below because a recheck that
	 * got scheduled would be pass two; both have to end terminal with no recheck armed.
	 */
	test("never landed behind a config gate maps to inactive and arms no recheck (volumeBoost global mode)", async () => {
		declareGateKind("config");
		// The shipped default, read from the real metadata so the "global" claim cannot drift.
		expect(volumeBoostMetadata.defaults.mode).toBe("global");
		const button: FeatureButton<typeof FEATURE_ID> = {
			...makeGatedButton({ render: false }),
			// volumeBoost's gate verbatim (src/features/volumeBoost/index.ts):
			// `shouldRender: ({ mode }) => mode === "per_video"`.
			shouldRender: (config) => (config as unknown as { mode?: string }).mode === "per_video"
		};
		const globalModeConfig = (): LoopConfig =>
			({
				...belowPlayerConfig(),
				mode: volumeBoostMetadata.defaults.mode
			}) as unknown as LoopConfig;

		const outcomes = await place(button, globalModeConfig());

		// Before the gate kind existed this was `deferred`: placementNeedsRecheck then armed the
		// 3s recheck, which re-ran this same pass and got `deferred` again - the endless loop.
		expect(outcomes).toEqual([{ detail: "inactive", landed: false, name: FEATURE_ID }]);
		expect(placementNeedsRecheck(outcomes)).toBe(false);

		const recheckPass = await place(button, globalModeConfig());

		expect(recheckPass).toEqual([{ detail: "inactive", landed: false, name: FEATURE_ID }]);
		expect(placementNeedsRecheck(recheckPass)).toBe(false);
		expect(button.add).not.toHaveBeenCalled();
	});
});

/**
 * The scheduling half of the gate kind, on the real seam end to end: feature metadata declares
 * how the gate resolves, placement turns that into an outcome, and `applyButtonPlacement` arms
 * the 3s recheck only on `deferred`. Everything here is real except menu readiness (which needs
 * a watch page) and the registry/lifecycle stubs the orchestrator is built with - so "the
 * recheck was never armed" is observed on the orchestrator's own timer instead of inferred from
 * the outcome alone.
 */
describe("gate kind decides whether placement arms the recheck", () => {
	/** volumeBoost's own feature shape: the shipped gate, the shipped defaults, one button. */
	const makeVolumeBoostFeature = (): AnyFeatureBase =>
		({
			buttons: [
				{
					add: vi.fn(() => Promise.resolve()),
					name: "volumeBoostButton",
					// The shipped gate verbatim; the config passed below carries the default mode.
					shouldRender: ({ mode }: { mode?: string }) => mode === "per_video"
				}
			],
			defaults: volumeBoostMetadata.defaults,
			id: "volumeBoost",
			schemaInput: {}
		}) as unknown as AnyFeatureBase;

	/** Shipped defaults with the feature switch on: mode stays `global`, so the gate is false. */
	const enabledGlobalConfig = (): configuration["volumeBoost"] => ({
		...volumeBoostMetadata.defaults,
		enabled: true
	});

	const makeOrchestrator = (feature: AnyFeatureBase): FeatureOrchestrator =>
		new FeatureOrchestrator(
			{
				getAll: () => [feature],
				getFeature: (id: FeatureKeys) => (id === feature.id ? feature : undefined),
				hasButtons: () => true
			} as unknown as FeatureRegistry,
			{} as unknown as FeatureLifecycleManager
		);

	test("volumeBoost's default mode (config gate, never landed) arms no 3s recheck", async () => {
		vi.useFakeTimers({ toFake: ["clearTimeout", "setTimeout"] });
		const orchestrator = makeOrchestrator(makeVolumeBoostFeature());
		orchestrator.setFeatureEnabled("volumeBoost", true);

		const outcomes = await orchestrator.verifyButtonPlacement(
			"volumeBoost",
			enabledGlobalConfig(),
			true
		);

		// The pass really ran (menu readiness touched) and produced the gate-kind answer.
		expect(mocks.enableFeatureMenuButton).toHaveBeenCalledTimes(1);
		expect(outcomes).toEqual([{ detail: "inactive", landed: false, name: "volumeBoostButton" }]);
		// The observable: `applyButtonPlacement` schedules only on deferred, so no recheck timer
		// exists - before the gate kind this armed one, and the tick below re-ran the pass.
		expect(vi.getTimerCount()).toBe(0);
		await vi.advanceTimersByTimeAsync(3000);
		expect(mocks.enableFeatureMenuButton).toHaveBeenCalledTimes(1);
	});
});
