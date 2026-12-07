import { describe, expect, test } from "vitest";

import { isActionNode, isGroupNode } from "@/src/features/_registry/types";
import { metadata } from "@/src/features/videoHistory/index.metadata";

describe("videoHistory settings metadata", () => {
	test("offers a clear-history action alongside the resume settings", () => {
		const actions = metadata.settings.flatMap((node) =>
			isGroupNode(node) ? node.children.filter(isActionNode) : []
		);

		expect(actions.map((action) => action.action)).toEqual(["clearVideoHistory"]);
	});
});
