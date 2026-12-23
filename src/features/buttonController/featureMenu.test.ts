import { describe, expect, test } from "vitest";

import { resolveMenuGeometry } from "./featureMenu";

/** One item (40px) plus the menu padding (16px): the floor `resolveMenuGeometry` keeps visible. */
const MIN_HEIGHT = 56;

describe("resolveMenuGeometry", () => {
	test("a box under the player keeps its wanted height and does not pin", () => {
		const { height, pinned } = resolveMenuGeometry(200, 400, MIN_HEIGHT);

		expect(height).toBe(200);
		expect(height).toBeLessThanOrEqual(400);
		expect(pinned).toBe(false);
	});

	test("a box taller than the player is capped to the space (the scroll case)", () => {
		// wanted > available > minHeight: the height is capped to the player and what does
		// not fit scrolls (`overflowY` in updateMenuSize). The capped box fits the space, so
		// there is no overflow to pin.
		const { height, pinned } = resolveMenuGeometry(400, 200, MIN_HEIGHT);

		expect(height).toBe(200);
		expect(height).toBeLessThanOrEqual(200);
		expect(pinned).toBe(false);
	});

	test("a very short player takes the one-item floor and pins the overflowing box", () => {
		// available < minHeight: the floor keeps at least one item visible even in a very
		// short player, at the cost of the box exceeding the space - clipping the only item
		// would be worse than a short scroll area. This is the ONLY shape where height may
		// exceed available, and where the projection says the box must be pinned to the top.
		const { height, pinned } = resolveMenuGeometry(200, 30, MIN_HEIGHT);

		expect(height).toBe(MIN_HEIGHT);
		expect(height).toBeGreaterThan(30);
		expect(pinned).toBe(true);
	});

	test("at the floor boundary the floor and the cap agree", () => {
		// available === minHeight: the two limits coincide, so the result is the wanted box
		// capped to the space and the floor never fires past it.
		expect(resolveMenuGeometry(200, MIN_HEIGHT, MIN_HEIGHT)).toEqual({
			height: MIN_HEIGHT,
			pinned: false
		});
		expect(resolveMenuGeometry(30, MIN_HEIGHT, MIN_HEIGHT)).toEqual({
			height: 30,
			pinned: false
		});
	});
});
