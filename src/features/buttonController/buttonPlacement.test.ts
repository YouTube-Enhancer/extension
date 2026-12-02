import { describe, expect, test } from "vitest";

import { placementNeedsRecheck, type PlacementOutcome } from "./buttonPlacement";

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
