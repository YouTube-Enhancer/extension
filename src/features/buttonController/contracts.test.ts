import { afterEach, describe, expect, test, vi } from "vitest";

import type { FeatureButton } from "@/src/features/_registry/types";
import type { ButtonPlacement, configuration } from "@/src/types";

import { removeButton } from "@/src/features/buttonController/ButtonController";
import { buttonPlacement } from "@/src/features/buttonController/buttonPlacement";
import {
	setTrackedButtonEnabled,
	setTrackedButtonInitialized,
	trackButton,
	untrackButton
} from "@/src/features/buttonController/buttonPlacementState";

const mocks = vi.hoisted(() => ({ removeTooltip: vi.fn() }));

// `removeButton`'s tooltip teardown is the contract under test, so the spy sits on the seam the plan
// names; the real module would only reach for `document.getElementById`, which the fake below answers.
vi.mock("@/src/utils/dom/tooltip", () => ({
	createTooltip: vi.fn(),
	removeTooltip: mocks.removeTooltip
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

type LoopConfig = configuration[typeof FEATURE_ID];

/** The config slice `resolveButtonConfig` hands back; omit `placement` to leave it unresolved. */
const makeConfig = (button: { enabled: boolean; placement?: ButtonPlacement }): LoopConfig =>
	({ button }) as unknown as LoopConfig;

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

afterEach(() => {
	untrackButton(FEATURE_ID);
	domAnswers.getElementById.clear();
	domAnswers.querySelector.clear();
	domAnswers.querySelectorAll.clear();
	mocks.removeTooltip.mockClear();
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
