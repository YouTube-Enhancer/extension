import type { Page } from "@playwright/test";

import type { PageType } from "@/src/features/_registry/types";

/**
 * Cumulative across runs: `--only` sessions upsert by `id`, so the emit step
 * always sees every recorded scenario (a partial manifest would delete other
 * features' media from the site).
 */
export type DemoManifest = {
	entries: DemoManifestEntry[];
	version: 1;
};

/** One recorded scenario in `demos/out/manifest.json`, awaiting encode + emit. */
export type DemoManifestEntry = {
	/** Whether tab audio was recorded (`audioFile` non-null iff true). */
	audio: boolean;
	/** Raw audio webm path relative to `demos/out`, when audio was recorded. */
	audioFile: null | string;
	/**
	 * Wall-clock ms from page creation to the audio recorder's start (the
	 * shared A/V time origin for audio scenarios); null when silent.
	 */
	audioStartMs: null | number;
	caption: string;
	featureId: string;
	id: string;
	pageType: PageType;
	/** ISO timestamp of the recording run. */
	recordedAt: string;
	/** Key in the website's `features.generated.ts`; validated by the emit step. */
	siteKey: string;
	/**
	 * Wall-clock ms from page creation to the video trim origin. For audio
	 * scenarios this equals `audioStartMs`, so encode trims line both files
	 * up by construction; silent scenarios lead the marker by 300 ms.
	 */
	startOffsetMs: number;
	/** Raw video webm path relative to `demos/out`. */
	video: string;
};

/**
 * One curated demo recording for the website (plan 002).
 *
 * Scenarios are presentations, not tests: they reuse the E2E helpers to drive
 * real features on real pages, but their job is to look deliberate on camera
 * (human-paced mouse movement, a settled beat before the change, a beat
 * after). The sanity assertion in {@link DemoScenario.run} is the line
 * between a demo and a video of nothing: it must fail the run when the
 * feature did not apply.
 */
export type DemoScenario = {
	/** Record tab audio through the in-page tap — only where sound matters. */
	audio?: boolean;
	/** Caption rendered under the video on the site. */
	caption: string;
	/** Extension feature id; drives the emitted `<featureId>.mp4` filename. */
	featureId: string;
	/** Scenario stem: unique across scenarios; working file name in `demos/out`. */
	id: string;
	/** Fixture page to stage the demo on. Never `"live"` (see runScenario). */
	pageType: PageType;
	/**
	 * Drive the demo and end on a sanity assertion: a feature that failed to
	 * apply must fail the run, never produce a video of nothing.
	 */
	run(page: Page): Promise<void>;
	/** Key in the website's `features.generated.ts`; validated by the emit step. */
	siteKey: string;
};
