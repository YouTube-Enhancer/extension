import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { buttonContainerId } from "@/src/features/buttonController/buttonPlacementState";
import { resumeContainerTracking } from "@/src/features/buttonController/containerTracking";

const mocks = vi.hoisted(() => ({
	activateContainerTracking: vi.fn(),
	activateFullscreenTracking: vi.fn(),
	ensureContainerPosition: vi.fn(),
	isFullscreenTrackingActive: vi.fn()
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
		activateFullscreenTracking: mocks.activateFullscreenTracking,
		ensureContainerPosition: mocks.ensureContainerPosition,
		isFullscreenTrackingActive: mocks.isFullscreenTrackingActive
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
	mocks.activateFullscreenTracking.mockReset();
	mocks.ensureContainerPosition.mockReset();
	mocks.isFullscreenTrackingActive.mockReset();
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

describe("startPlacementTracking / fullscreen re-arm", () => {
	/**
	 * `lastFullscreenChange` is module-scoped state in `containerTracking`, so each test gets a
	 * fresh instance: a callback stored by one test must not make "never armed" true for the next
	 * (the same reason `configProvider.test.ts` re-imports its module per test).
	 */
	let tracking: typeof import("@/src/features/buttonController/containerTracking");

	beforeEach(async () => {
		vi.resetModules();
		tracking = await import("@/src/features/buttonController/containerTracking");
	});

	test("arms nothing new and does not throw when no button was ever added", () => {
		tracking.resumeContainerTracking();

		expect(mocks.isFullscreenTrackingActive).not.toHaveBeenCalled();
		expect(mocks.activateFullscreenTracking).not.toHaveBeenCalled();
	});

	test("re-arms fullscreen tracking with the stored callback after navigation stopped it", () => {
		const onFullscreenChange = () => undefined;
		tracking.startPlacementTracking(onFullscreenChange);
		expect(mocks.activateFullscreenTracking).toHaveBeenCalledWith(onFullscreenChange);
		// Navigation's `deactivate()` leaves the observer stopped; resume must arm it again
		// with the same callback `ButtonController` owns.
		mocks.isFullscreenTrackingActive.mockReturnValue(false);
		mocks.activateFullscreenTracking.mockClear();
		containers.set(buttonContainerId, { querySelector: () => ({ tagName: "BUTTON" }) });

		tracking.resumeContainerTracking();

		expect(mocks.activateFullscreenTracking).toHaveBeenCalledTimes(1);
		expect(mocks.activateFullscreenTracking).toHaveBeenCalledWith(onFullscreenChange);
		expect(mocks.activateContainerTracking).toHaveBeenCalledTimes(1);
		expect(mocks.ensureContainerPosition).toHaveBeenCalledTimes(1);
	});

	test("re-arms fullscreen tracking even when the container is an empty leftover", () => {
		const onFullscreenChange = () => undefined;
		tracking.startPlacementTracking(onFullscreenChange);
		mocks.isFullscreenTrackingActive.mockReturnValue(false);
		mocks.activateFullscreenTracking.mockClear();
		containers.set(buttonContainerId, { querySelector: () => null });

		tracking.resumeContainerTracking();

		// The fullscreen re-arm runs before the container early return, so the ordering
		// guarantee holds for buttons placed outside the below-player container too.
		expect(mocks.activateFullscreenTracking).toHaveBeenCalledTimes(1);
		expect(mocks.activateFullscreenTracking).toHaveBeenCalledWith(onFullscreenChange);
		expect(mocks.activateContainerTracking).not.toHaveBeenCalled();
	});

	test("re-arms fullscreen tracking when no container survived the navigation", () => {
		const onFullscreenChange = () => undefined;
		tracking.startPlacementTracking(onFullscreenChange);
		mocks.isFullscreenTrackingActive.mockReturnValue(false);
		mocks.activateFullscreenTracking.mockClear();

		tracking.resumeContainerTracking();

		expect(mocks.activateFullscreenTracking).toHaveBeenCalledTimes(1);
		expect(mocks.activateFullscreenTracking).toHaveBeenCalledWith(onFullscreenChange);
		expect(mocks.activateContainerTracking).not.toHaveBeenCalled();
	});
});
