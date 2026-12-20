import { afterEach, describe, expect, test, vi } from "vitest";

import { buttonPlacement, placementNeedsRecheck, type PlacementOutcome } from "./buttonPlacement";

const mocks = vi.hoisted(() => ({ resumeContainerTracking: vi.fn() }));

/**
 * `invalidateCache`'s contract on navigation is "resume container tracking"; the real
 * `containerTracking` module needs a DOM document (Node has none), so the seam it calls is
 * faked here while the rest of the module loads for real.
 */
vi.mock("@/src/features/buttonController/containerTracking", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/src/features/buttonController/containerTracking")>()),
	resumeContainerTracking: mocks.resumeContainerTracking
}));

afterEach(() => {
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
