import { afterEach, describe, expect, test, vi } from "vitest";

import type { FeatureButton } from "@/src/features/_registry/types";
import type { AllButtonNames, configuration } from "@/src/types";

import {
	clearContainerNodes,
	setTrackedButtonEnabled,
	setTrackedButtonInitialized,
	setTrackedButtonPlacement,
	trackButton,
	untrackButton
} from "@/src/features/buttonController/buttonPlacementState";
import { getFeatureButtonId } from "@/src/features/buttonController/featureMenu";

import {
	buttonPlacement,
	placementNeedsRecheck,
	type PlacementOutcome,
	type PriorityPlacementItem
} from "./buttonPlacement";

const mocks = vi.hoisted(() => ({
	enableFeatureMenuButton: vi.fn(() => Promise.resolve()),
	resumeContainerTracking: vi.fn()
}));

/**
 * `invalidateCache`'s contract on navigation is "resume container tracking"; the real
 * `containerTracking` module needs a DOM document (Node has none), so the seam it calls is
 * faked here while the rest of the module loads for real.
 */
vi.mock("@/src/features/buttonController/containerTracking", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/src/features/buttonController/containerTracking")>()),
	resumeContainerTracking: mocks.resumeContainerTracking
}));

// Menu readiness is what `ensureReadiness` awaits when a pass has work: this spy makes "readiness
// was/was not touched" observable instead of inferred (same seam contracts.test.ts pins).
vi.mock("@/src/features/buttonController/featureMenu", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/src/features/buttonController/featureMenu")>()),
	enableFeatureMenuButton: mocks.enableFeatureMenuButton
}));

/**
 * Node has no DOM. The fake document answers per selector/id so the placement pass can run its
 * presence checks (`allButtonsUnchanged` and `placeOneButton` turn on them). Same house pattern
 * as contracts.test.ts.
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

// A non-watch href keeps menu readiness inert if the real module ever runs; the spy above is
// what the assertions actually read.
Object.defineProperty(globalThis, "window", {
	configurable: true,
	value: {
		addEventListener: () => {},
		location: { href: "https://www.youtube.com/" },
		removeEventListener: () => {}
	}
});

/** `getPlacementRoot("below_player")` resolves through this id, so it doubles as the placement answer. */
const CONTAINER_ID = "yte-button-container";

type LoopConfig = configuration["loopButton"];

/** The config slice `resolveButtonConfig` reads (both test features declare the `button` path). */
const belowPlayerConfig = (): LoopConfig =>
	({ button: { enabled: true, placement: "below_player" } }) as unknown as LoopConfig;

/**
 * Seeds the tracked + DOM state `allButtonsUnchanged` wants for a landed `below_player` button:
 * initialized/enabled tracked flags, `currentPlacement` matching the config, and the button
 * under the placement root. `trackButton` only seeds the static placement field, so the
 * read-back one the predicate compares (`currentPlacement`) is written separately.
 */
const seedLandedButton = (buttonName: AllButtonNames): void => {
	const buttonId = getFeatureButtonId(buttonName);
	trackButton(
		buttonName,
		"feature_menu",
		"same",
		"label",
		{} as SVGSVGElement,
		() => {},
		false,
		false,
		"feature_menu"
	);
	setTrackedButtonEnabled(buttonName, true);
	setTrackedButtonInitialized(buttonName, true);
	setTrackedButtonPlacement(buttonName, "below_player");
	const element = {
		remove: () => {
			domAnswers.querySelectorAll.delete(`#${buttonId}`);
			domAnswers.querySelector.delete(`#${buttonId}`);
		}
	};
	domAnswers.getElementById.set(CONTAINER_ID, {
		querySelectorAll: (selector: string) => domAnswers.querySelectorAll.get(selector) ?? []
	});
	domAnswers.querySelectorAll.set(`#${buttonId}`, [element]);
	domAnswers.querySelector.set(`#${buttonId}`, element);
};

/** A one-button item with a counting `shouldRender` gate, for the evaluation-count cases. */
const makeItem = (
	featureId: "loopButton" | "volumeBoost",
	buttonName: AllButtonNames,
	gate: () => boolean,
	priority: number
): PriorityPlacementItem => {
	const button: FeatureButton = {
		add: vi.fn(() => Promise.resolve()),
		name: buttonName,
		shouldRender: gate
	};
	return {
		buttons: [button],
		canEnable: true,
		config: belowPlayerConfig(),
		featureId,
		priority
	};
};

afterEach(() => {
	untrackButton("loopButton");
	untrackButton("volumeBoostButton");
	clearContainerNodes();
	domAnswers.getElementById.clear();
	domAnswers.querySelector.clear();
	domAnswers.querySelectorAll.clear();
	mocks.enableFeatureMenuButton.mockClear();
	mocks.resumeContainerTracking.mockClear();
});

/**
 * The predicate only reads `detail`, so the table entries below carry a placeholder `name`
 * (cast because it is not a real `AllButtonNames` member) and nothing else.
 */
const outcome = (detail: PlacementOutcome["detail"], landed: boolean): PlacementOutcome =>
	({ detail, landed, name: "testButton" }) as unknown as PlacementOutcome;

describe("placementNeedsRecheck", () => {
	const table: ReadonlyArray<[label: string, outcomes: PlacementOutcome[], expected: boolean]> = [
		["no outcomes", [], false],
		["removed is terminal", [outcome("removed", false)], false],
		["inactive is terminal", [outcome("inactive", false)], false],
		["deferred needs another pass", [outcome("deferred", false)], true],
		["landed is terminal", [outcome("landed", true)], false],
		["unchanged is terminal", [outcome("unchanged", true)], false],
		[
			"mixed outcomes with one deferred",
			[outcome("landed", true), outcome("deferred", false)],
			true
		]
	];

	test.each(table)("%s → %j", (_label, outcomes, expected) => {
		expect(placementNeedsRecheck(outcomes)).toBe(expected);
	});
});

describe("invalidateCache", () => {
	/**
	 * The navigation seam: `yt-navigate-start` stops the placement observers and the
	 * post-navigation placement pass only re-arms them when a below_player button actually
	 * re-adds. A container that survived the re-render resolves as "unchanged", so without
	 * this resume the observers stay dead for the rest of the page session (#1535).
	 */
	test("resumes container tracking so a surviving container keeps its observers", () => {
		buttonPlacement.invalidateCache();

		expect(mocks.resumeContainerTracking).toHaveBeenCalledTimes(1);
	});
});

/**
 * The evaluation-count contract of `placeFeaturesByPriority`: `allButtonsUnchanged` is a pure
 * predicate whose `shouldRender` probe can be a bounded DOM wait, so one pass asks it at most
 * once per feature. Before the verdict map the pass asked it twice for features the scan had
 * already settled (once in the `needsWork` scan, again in the placement loop).
 */
describe("placeFeaturesByPriority predicate evaluation", () => {
	test("asks the unchanged predicate once per feature when everything is unchanged", async () => {
		const gateLoop = vi.fn(() => true);
		const gateVolume = vi.fn(() => true);
		seedLandedButton("loopButton");
		seedLandedButton("volumeBoostButton");
		const items = [
			makeItem("loopButton", "loopButton", gateLoop, 0),
			makeItem("volumeBoost", "volumeBoostButton", gateVolume, 1)
		];

		const results = await buttonPlacement.placeFeaturesByPriority(items);

		expect(gateLoop).toHaveBeenCalledTimes(1);
		expect(gateVolume).toHaveBeenCalledTimes(1);
		expect(results.get("loopButton")).toEqual([
			{ detail: "unchanged", landed: true, name: "loopButton" }
		]);
		expect(results.get("volumeBoost")).toEqual([
			{ detail: "unchanged", landed: true, name: "volumeBoostButton" }
		]);
		// The scan's short-circuit survives the cache: nothing needed work, so the readiness
		// promise was never touched.
		expect(mocks.enableFeatureMenuButton).not.toHaveBeenCalled();
	});

	test("asks the unchecked feature's predicate exactly once in the second loop", async () => {
		const gateWork = vi.fn(() => true);
		const gateUnchecked = vi.fn(() => true);
		// Only the second feature is landed: the first one needs work, which is what makes the
		// scan break before it ever reaches the second (its verdict is the map's miss path).
		seedLandedButton("volumeBoostButton");
		const items = [
			makeItem("loopButton", "loopButton", gateWork, 0),
			makeItem("volumeBoost", "volumeBoostButton", gateUnchecked, 1)
		];

		const results = await buttonPlacement.placeFeaturesByPriority(items);

		// The feature the scan never reached decides in the second loop - exactly once, not
		// skipped (a stale verdict would strand its buttons) and not asked twice.
		expect(gateUnchecked).toHaveBeenCalledTimes(1);
		expect(results.get("volumeBoost")).toEqual([
			{ detail: "unchanged", landed: true, name: "volumeBoostButton" }
		]);
		// The first feature really needed work: its button went through the placement path
		// instead of the unchanged shortcut.
		expect(gateWork).toHaveBeenCalledTimes(1);
		expect(results.get("loopButton")?.[0]?.detail).not.toBe("unchanged");
	});
});
