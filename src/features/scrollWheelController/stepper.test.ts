import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { createWheelStepper } from "@/src/features/scrollWheelController/stepper";

/** A Firefox line-mode mouse notch: 3 lines per detent. */
const LINE_NOTCH = 3;
/** One apply interval plus a millisecond, so the next feed is not rate limited. */
const PAST_APPLY_INTERVAL_MS = 81;

/** The stepper only reads deltaY, so a plain object is enough to stand in for a wheel event. */
const wheelEvent = (deltaY: number): WheelEvent => ({ deltaY }) as WheelEvent;

function collectSteps() {
	const steps: number[] = [];
	const stepper = createWheelStepper((value) => steps.push(value));
	return { stepper, steps };
}

/** Moves the mocked clock past the apply interval without firing pending flush timers. */
const skipRateLimit = () => vi.setSystemTime(Date.now() + PAST_APPLY_INTERVAL_MS);

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe("createWheelStepper", () => {
	test("turns one notch into one step", () => {
		const { stepper, steps } = collectSteps();
		stepper.feed(wheelEvent(LINE_NOTCH));
		expect(steps).toEqual([1]);
	});

	test("counts a coalesced burst as several steps without inflating the notch size", () => {
		const { stepper, steps } = collectSteps();
		stepper.feed(wheelEvent(LINE_NOTCH));
		skipRateLimit();
		// A fast spin reports three notches in one event. If it were taken as the new notch
		// size, every later notch would be a third of a step.
		stepper.feed(wheelEvent(LINE_NOTCH * 3));
		skipRateLimit();
		stepper.feed(wheelEvent(LINE_NOTCH));
		expect(steps).toEqual([1, 3, 1]);
	});

	test("still recalibrates on a larger, non-multiple delta", () => {
		const { stepper, steps } = collectSteps();
		// First event of a trackpad gesture: a small sub-event sets a too-small notch.
		stepper.feed(wheelEvent(2));
		skipRateLimit();
		// A later, genuinely larger delta is not a multiple of it, so it re-calibrates.
		stepper.feed(wheelEvent(31));
		skipRateLimit();
		stepper.feed(wheelEvent(31));
		expect(steps).toEqual([1, 1, 1]);
	});

	test("resets the accumulator on a direction change", () => {
		const { stepper, steps } = collectSteps();
		stepper.feed(wheelEvent(100));
		stepper.feed(wheelEvent(30));
		skipRateLimit();
		stepper.feed(wheelEvent(-30));
		skipRateLimit();
		stepper.feed(wheelEvent(-70));
		expect(steps).toEqual([1, -1]);
	});

	test("flushes deferred input with a trailing apply instead of dropping it", () => {
		const { stepper, steps } = collectSteps();
		stepper.feed(wheelEvent(100));
		// Same tick: rate limited, so the second notch is deferred to the trailing flush.
		stepper.feed(wheelEvent(100));
		expect(steps).toEqual([1]);
		vi.advanceTimersByTime(100);
		expect(steps).toEqual([1, 1]);
	});

	test("drains a large burst across trailing applies", () => {
		const { stepper, steps } = collectSteps();
		stepper.feed(wheelEvent(100));
		stepper.feed(wheelEvent(900));
		vi.advanceTimersByTime(1000);
		expect(steps.reduce((total, value) => total + value, 0)).toBe(10);
	});

	test("starts over with a fresh calibration when a stepper is recreated", () => {
		const first = collectSteps();
		first.stepper.feed(wheelEvent(LINE_NOTCH * 3));
		// A new stepper (enable, navigation) recalibrates from its own first event.
		const second = collectSteps();
		second.stepper.feed(wheelEvent(LINE_NOTCH));
		expect(second.steps).toEqual([1]);
	});
});
