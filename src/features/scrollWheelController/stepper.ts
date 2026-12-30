import type { Nullable } from "@/src/types";

import { clamp } from "@/src/utils/math";

const APPLY_INTERVAL_MS = 80;
const DELTA_PER_STEP = 100;
const GESTURE_GAP_MS = 250;
const MAX_STEPS_PER_APPLY = 3;
/** How close a delta has to be to a whole multiple of the notch to count as several notches. */
const NOTCH_MULTIPLE_TOLERANCE = 0.05;

export type WheelStepper = {
	cancel: () => void;
	feed: (event: WheelEvent) => void;
};

/**
 * Turns raw wheel events into discrete steps.
 *
 * - Deltas are normalized across devices so one mouse notch equals one step
 *   and trackpads accumulate proportionally instead of stepping per event.
 * - Applies are rate limited, but deferred input is flushed by a trailing
 *   timer instead of being dropped.
 * - The accumulator resets on direction changes and after an idle gap, so
 *   residue from a previous gesture can never fire steps in the wrong
 *   direction.
 *
 * @param onSteps - Receives the step count to apply; positive means the wheel scrolled down.
 * @returns The stepper; `feed` it wheel events, `cancel` it on teardown.
 */
export function createWheelStepper(onSteps: (steps: number) => void): WheelStepper {
	resetWheelCalibration();
	let accumulated = 0;
	let flushTimer: Nullable<ReturnType<typeof setTimeout>> = null;
	let lastApplyTime = 0;
	let lastEventTime = 0;

	const clearFlushTimer = () => {
		if (flushTimer === null) return;
		clearTimeout(flushTimer);
		flushTimer = null;
	};
	const scheduleFlush = (delay: number) => {
		if (flushTimer !== null) return;
		flushTimer = setTimeout(() => {
			flushTimer = null;
			apply(Date.now());
		}, delay);
	};
	const apply = (now: number) => {
		const steps = clamp(
			Math.trunc(accumulated / DELTA_PER_STEP),
			-MAX_STEPS_PER_APPLY,
			MAX_STEPS_PER_APPLY
		);
		if (steps === 0) return;
		accumulated -= steps * DELTA_PER_STEP;
		lastApplyTime = now;
		if (Math.abs(accumulated) >= DELTA_PER_STEP) scheduleFlush(APPLY_INTERVAL_MS);
		onSteps(steps);
	};

	return {
		cancel: clearFlushTimer,
		feed: (event: WheelEvent) => {
			const delta = normalizeWheelDelta(event);
			if (delta === 0) return;
			const now = Date.now();
			const changesDirection = accumulated !== 0 && Math.sign(delta) !== Math.sign(accumulated);
			if (changesDirection || now - lastEventTime > GESTURE_GAP_MS) {
				accumulated = 0;
				clearFlushTimer();
			}
			lastEventTime = now;
			accumulated += delta;
			const sinceLastApply = now - lastApplyTime;
			if (sinceLastApply >= APPLY_INTERVAL_MS) {
				clearFlushTimer();
				apply(now);
			} else if (Math.abs(accumulated) >= DELTA_PER_STEP) {
				scheduleFlush(APPLY_INTERVAL_MS - sinceLastApply);
			}
		}
	};
}

let notchPixels: Nullable<number> = null;

export function resetWheelCalibration() {
	notchPixels = null;
}

/**
 * Whether `abs` is several notches coalesced into one event rather than a larger notch. A fast
 * wheel spin arrives as one event whose delta is a whole multiple of the notch, and treating it
 * as a new notch size would inflate the calibration for the rest of the session: every later
 * notch would then be a fraction of a step, so the wheel gets slower and slower until it does
 * nothing. Only a recreated stepper (`resetWheelCalibration`) starts over.
 */
function isNotchMultiple(abs: number): boolean {
	// A 1-unit notch makes every delta a "multiple", which would freeze the calibration at the
	// first (possibly tiny) trackpad sub-event; below 2 keep the plain >2x correction instead.
	if (notchPixels === null || notchPixels < 2) return false;
	const ratio = abs / notchPixels;
	if (ratio < 2) return false;
	return Math.abs(ratio - Math.round(ratio)) <= NOTCH_MULTIPLE_TOLERANCE;
}

function normalizeWheelDelta(event: WheelEvent): number {
	const { deltaY: raw } = event;
	if (raw === 0) return 0;
	const abs = Math.abs(raw);
	// Calibrate on the first non-zero event so one mouse notch always equals
	// DELTA_PER_STEP regardless of the browser's deltaMode or lines-per-notch.
	if (notchPixels === null || (abs > notchPixels * 2 && !isNotchMultiple(abs))) {
		// The >2x guard avoids recalibrating on trackpad sub-events while
		// still catching the first real notch from any device.
		notchPixels = abs;
	}
	return (raw / notchPixels) * DELTA_PER_STEP;
}
