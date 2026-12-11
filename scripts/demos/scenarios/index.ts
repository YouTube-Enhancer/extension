import type { DemoScenario } from "../types";

import { deepDarkCSS } from "./deepDarkCSS";
import { hideShorts } from "./hideShorts";
import { playerQuality } from "./playerQuality";
import { screenshotButton } from "./screenshotButton";
import { scrollWheelSpeedControl } from "./scrollWheelSpeedControl";
import { scrollWheelVolumeControl } from "./scrollWheelVolumeControl";

/**
 * Every scenario `pnpm demos` records, in run order (plan 002 Step 8 table).
 *
 * Keep this list explicit — no glob magic: tsx has no Vite `import.meta.glob`,
 * and a hand-registered list is the type check that a scenario file actually
 * got wired up.
 *
 * custom-css is deliberately absent (maintainer, 2026-12-11): the home page
 * renders its dedicated in-page demo (`CustomCssShortsDemo`) instead of any
 * video, so a recording had nowhere real to show. To bring it back: restore
 * the scenario file, register it here, re-record, emit.
 */
export const scenarios: DemoScenario[] = [
	scrollWheelVolumeControl,
	scrollWheelSpeedControl,
	screenshotButton,
	playerQuality,
	deepDarkCSS,
	hideShorts
];
