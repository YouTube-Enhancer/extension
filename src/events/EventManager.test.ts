import { beforeEach, describe, expect, test, vi } from "vitest";

import eventManager from "@/src/events/EventManager";

/**
 * Node ships a spec-compliant `EventTarget`, so the seam runs against real dispatch rather than a
 * mock: a capture-phase registration only tears down when the options are remembered and handed
 * back to `removeEventListener`, which is exactly what the migrated manual pairs rely on.
 */
const makeTarget = (): Document => new EventTarget() as Document;

beforeEach(() => {
	eventManager.removeAllEventListeners();
});

describe("eventManager listener lifecycle", () => {
	test("removeEventListeners(id) tears down what addEventListener registered", () => {
		const target = makeTarget();
		const handler = vi.fn();
		eventManager.addEventListener(target, "click", handler, "maximizePlayerButton");
		target.dispatchEvent(new Event("click"));
		expect(handler).toHaveBeenCalledTimes(1);

		eventManager.removeEventListeners("maximizePlayerButton");
		target.dispatchEvent(new Event("click"));
		expect(handler).toHaveBeenCalledTimes(1);
	});

	test("removes capture and bubble registrations symmetrically", () => {
		const target = makeTarget();
		const bubble = vi.fn();
		const capture = vi.fn();
		eventManager.addEventListener(target, "click", bubble, "maximizePlayerButton");
		eventManager.addEventListener(target, "click", capture, "maximizePlayerButton", {
			capture: true
		});
		// The options must ride along with the registration; dropping them would leave the capture
		// listener unremovable (removal matches on the capture flag).
		expect(
			eventManager.listeners.get("maximizePlayerButton")?.get(target)?.get("click")?.[1]?.options
		).toEqual({ capture: true });

		target.dispatchEvent(new Event("click"));
		expect(bubble).toHaveBeenCalledTimes(1);
		expect(capture).toHaveBeenCalledTimes(1);

		eventManager.removeEventListeners("maximizePlayerButton");
		target.dispatchEvent(new Event("click"));
		expect(bubble).toHaveBeenCalledTimes(1);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	test("keeps two features' listeners independent", () => {
		const target = makeTarget();
		const first = vi.fn();
		const second = vi.fn();
		eventManager.addEventListener(target, "keydown", first, "blockNumberKeySeeking", {
			capture: true
		});
		eventManager.addEventListener(target, "keydown", second, "miniPlayer");

		eventManager.removeEventListeners("blockNumberKeySeeking");
		target.dispatchEvent(new Event("keydown"));
		expect(first).toHaveBeenCalledTimes(0);
		expect(second).toHaveBeenCalledTimes(1);

		eventManager.removeEventListeners("miniPlayer");
		target.dispatchEvent(new Event("keydown"));
		expect(second).toHaveBeenCalledTimes(1);
	});

	test("removal is idempotent", () => {
		const target = makeTarget();
		const handler = vi.fn();
		eventManager.addEventListener(target, "keydown", handler, "miniPlayer");
		target.dispatchEvent(new Event("keydown"));
		expect(handler).toHaveBeenCalledTimes(1);

		eventManager.removeEventListeners("miniPlayer");
		expect(() => eventManager.removeEventListeners("miniPlayer")).not.toThrow();
		expect(() => eventManager.removeEventListeners("miniPlayer")).not.toThrow();
		target.dispatchEvent(new Event("keydown"));
		expect(handler).toHaveBeenCalledTimes(1);
	});
});
