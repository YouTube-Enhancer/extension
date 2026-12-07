import { describe, expect, test } from "vitest";

import { metadataRegistry } from "@/src/features/_registry/featureMetadataRegistry";

import type { ButtonOrderKey } from "./buttonOrder";

import {
	compareButtonOrderKeys,
	getButtonOrderKey,
	insertInButtonOrder,
	markButtonOrderTarget
} from "./buttonOrder";

/**
 * `insertInButtonOrder` reads a container's children, which the node test runner has none of. This
 * is the smallest stand-in that behaves the way it relies on: `children` as an array, `insertBefore`,
 * `after`, and the data attribute that names each sibling.
 */
type FakeContainer = {
	children: FakeElement[];
	insertBefore(node: FakeElement, ref: FakeElement): void;
};

type FakeElement = {
	after(node: FakeElement): void;
	attrs: Map<string, string>;
	getAttribute(name: string): null | string;
	name: string;
	parent: FakeContainer | null;
	setAttribute(name: string, value: string): void;
};

function makeContainer(): FakeContainer {
	const container: FakeContainer = {
		children: [],
		insertBefore(node, ref) {
			container.children.splice(container.children.indexOf(ref), 0, node);
			node.parent = container;
		}
	};
	return container;
}

/** `marked` is false for elements the extension did not place, such as YouTube's own controls. */
function makeElement(name: string, marked = true): FakeElement {
	const element: FakeElement = {
		after(node) {
			const { parent } = element;
			if (!parent) throw new Error(`"${name}" has no container to insert into`);
			parent.children.splice(parent.children.indexOf(element) + 1, 0, node);
			node.parent = parent;
		},
		attrs: new Map<string, string>(),
		getAttribute: (attr) => element.attrs.get(attr) ?? null,
		name,
		parent: null,
		setAttribute: (attr, value) => element.attrs.set(attr, value)
	};
	if (marked) markButtonOrderTarget(element as unknown as Element, name);
	return element;
}

/** Mirrors `placeButton`: insert at the declared slot, or fall back to the end of the container. */
function place(container: FakeContainer, name: string): void {
	const element = makeElement(name);
	const inserted = insertInButtonOrder(
		container as unknown as HTMLElement,
		element as unknown as HTMLElement,
		name
	);
	if (!inserted) {
		container.children.push(element);
		element.parent = container;
	}
}

const namesOf = (container: FakeContainer): string[] => container.children.map((c) => c.name);

describe("insertInButtonOrder", () => {
	test("the row comes out identical whichever order the buttons arrive in", () => {
		const arrivalOrders = [
			["screenshotButton", "rewindButton", "loopButton", "flipVideoHorizontalButton"],
			["flipVideoHorizontalButton", "loopButton", "rewindButton", "screenshotButton"],
			["loopButton", "screenshotButton", "flipVideoHorizontalButton", "rewindButton"]
		];

		const rows = arrivalOrders.map((arrival) => {
			const container = makeContainer();
			for (const name of arrival) place(container, name);
			return namesOf(container);
		});

		expect(rows[1]).toEqual(rows[0]);
		expect(rows[2]).toEqual(rows[0]);
		// The surviving row follows the declared `buttonOrder`: seek, playback, capture, view.
		expect(rows[0]).toEqual([
			"rewindButton",
			"loopButton",
			"screenshotButton",
			"flipVideoHorizontalButton"
		]);
	});

	test("a button re-added on its own returns to its slot inside its feature's group", () => {
		const container = makeContainer();
		for (const name of ["rewindButton", "forwardButton", "loopButton"]) place(container, name);
		expect(namesOf(container)).toEqual(["rewindButton", "forwardButton", "loopButton"]);

		// A controls re-render destroyed only `forwardButton`, so it comes back last - after the
		// row has already been rebuilt without it.
		const [stale] = container.children.splice(1, 1);
		stale.parent = null;
		place(container, "forwardButton");

		expect(namesOf(container)).toEqual(["rewindButton", "forwardButton", "loopButton"]);
	});

	test("siblings the extension did not place keep their position", () => {
		const container = makeContainer();
		place(container, "loopButton");
		const youtubeControl = makeElement("ytp-settings-button", false);
		container.children.push(youtubeControl);
		youtubeControl.parent = container;

		place(container, "screenshotButton");

		expect(namesOf(container)).toEqual(["loopButton", "screenshotButton", "ytp-settings-button"]);
	});

	test("an empty container reports that it has no slot to insert at", () => {
		const container = makeContainer();

		expect(
			insertInButtonOrder(
				container as unknown as HTMLElement,
				makeElement("loopButton") as unknown as HTMLElement,
				"loopButton"
			)
		).toBe(false);
	});
});

describe("getButtonOrderKey", () => {
	test("reads the feature's declaration and the button's index within it", () => {
		const rewind = getButtonOrderKey("rewindButton");
		const forward = getButtonOrderKey("forwardButton");

		// Both belong to `forwardRewindButtons`, so they share its declared order...
		expect(rewind[0]).toBe(forward[0]);
		expect(rewind[1]).toBe("forwardRewindButtons");
		// ...and stay adjacent in the order the feature declares them, which is the order its
		// `buttons` array places them in.
		expect(compareButtonOrderKeys(rewind, forward)).toBeLessThan(0);
	});

	test("an unowned name falls back to the lowest slot", () => {
		expect(getButtonOrderKey("notAButton")).toEqual([0, "", 0]);
	});
});

describe("compareButtonOrderKeys", () => {
	test("equal declarations fall back to a fixed feature-id comparison", () => {
		const first: ButtonOrderKey = [0, "alphaFeature", 0];
		const second: ButtonOrderKey = [0, "zetaFeature", 0];

		// Without this the tie would resolve to registration order, which is the order concurrent
		// chunk imports happened to finish - a different answer on every page load.
		expect(compareButtonOrderKeys(first, second)).toBeLessThan(0);
		expect(compareButtonOrderKeys(second, first)).toBeGreaterThan(0);
		expect(compareButtonOrderKeys(first, first)).toBe(0);
	});
});

describe("buttonOrder declarations", () => {
	test("every feature that owns buttons declares where they go", () => {
		const missing = metadataRegistry
			.getAll()
			.filter((metadata) => metadata.button && typeof metadata.buttonOrder !== "number")
			.map((metadata) => metadata.id);

		expect(missing).toEqual([]);
	});
});
