import { afterEach, describe, expect, test, vi } from "vitest";

import { buttonContainerId } from "@/src/features/buttonController/buttonPlacementState";
import { resumeContainerTracking } from "@/src/features/buttonController/containerTracking";

const mocks = vi.hoisted(() => ({
	activateContainerTracking: vi.fn(),
	ensureContainerPosition: vi.fn()
}));

/**
 * The real transition module owns DOM observers Node cannot construct; the contract under test
 * is *which* calls `resumeContainerTracking` makes, so only its two entry points are faked.
 * The selector helpers the rest of the module re-exports are stubbed to keep the mock total.
 */
vi.mock("@/src/features/buttonController/placementTransition", () => ({
	isFullscreen: () => false,
	isInTheaterMode: () => false,
	placementTransition: {
		activateContainerTracking: mocks.activateContainerTracking,
		ensureContainerPosition: mocks.ensureContainerPosition
	}
}));

/** Per-test answers for `document.getElementById`, the only DOM read the contract turns on. */
const containers = new Map<string, null | { querySelector: (selector: string) => unknown }>();

Object.defineProperty(globalThis, "document", {
	configurable: true,
	value: {
		getElementById: (id: string) => containers.get(id) ?? null
	}
});

afterEach(() => {
	containers.clear();
	mocks.activateContainerTracking.mockReset();
	mocks.ensureContainerPosition.mockReset();
});

describe("resumeContainerTracking", () => {
	test("re-arms the observers and re-homes a container that still holds buttons", () => {
		containers.set(buttonContainerId, { querySelector: () => ({ tagName: "BUTTON" }) });

		resumeContainerTracking();

		expect(mocks.activateContainerTracking).toHaveBeenCalledTimes(1);
		expect(mocks.ensureContainerPosition).toHaveBeenCalledTimes(1);
	});

	test("stays out of the way when the navigation left no container behind", () => {
		resumeContainerTracking();

		expect(mocks.activateContainerTracking).not.toHaveBeenCalled();
		expect(mocks.ensureContainerPosition).not.toHaveBeenCalled();
	});

	test("ignores an empty leftover container that has nothing to position", () => {
		containers.set(buttonContainerId, { querySelector: () => null });

		resumeContainerTracking();

		expect(mocks.activateContainerTracking).not.toHaveBeenCalled();
		expect(mocks.ensureContainerPosition).not.toHaveBeenCalled();
	});
});
