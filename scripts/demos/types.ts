import type { Page } from "@playwright/test";

import type { FeatureKeys, PageType, PrefixedPath } from "@/src/features/_registry/types";
import type { FixtureCapabilities } from "@/src/utils/_tests/capabilities";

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
	/** Alt text for `kind: "still"` image entries (required at record time). */
	alt?: string;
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
	/**
	 * `"video"` or `"still"`; absent = video (manifests written before the
	 * field existed). Exactly one media file exists per entry: the raw/encoded video,
	 * or the still PNG (plus a JPG fallback after re-encode).
	 */
	kind?: "still" | "video";
	pageType: PageType;
	/** ISO timestamp of the recording run. */
	recordedAt: string;
	/**
	 * Viewport/recording size of this entry in px. Absent on entries recorded
	 * before sizes were configurable - those were all 1280x720.
	 */
	recordSize?: { height: number; width: number };
	/**
	 * Content hash of the scenario file plus its pixel-relevant imports at
	 * record time (see `scenarioHash.ts`); what `--stale` compares against.
	 * Absent on entries recorded before the field existed.
	 */
	scenarioHash?: string;
	/** Key in the website's `features.generated.ts`; validated by the emit step. */
	siteKey: string;
	/**
	 * Wall-clock ms from page creation to the video trim origin. For audio
	 * scenarios this equals `audioStartMs`, so encode trims line both files
	 * up by construction; silent scenarios lead the marker by 300 ms.
	 */
	startOffsetMs: number;
	/** Raw video webm path relative to `demos/out`; absent for stills. */
	video?: string;
};

/**
 * One curated demo recording for the website.
 *
 * Scenarios are presentations, not tests: they reuse the E2E helpers to drive
 * real features on real pages, but their job is to look deliberate on camera
 * (human-paced mouse movement, a settled beat before the change, a beat
 * after). The sanity assertion in {@link DemoScenario.run} is the line
 * between a demo and a video of nothing: it must fail the run when the
 * feature did not apply.
 */
export type DemoScenario = {
	/** Required for `kind: "still"` — the site's image media demands alt text. */
	alt?: string;
	/** Record tab audio through the in-page tap — only where sound matters. */
	audio?: boolean;
	/**
	 * Content subjects the infra must verify before `run` (see
	 * {@link DemoSubjectCapability}): verification runs OUTSIDE the clip on
	 * the scenario's designated page (`designatedPageType`) and may stage a
	 * scroll position on that same page; it never substitutes another page
	 * as the recording start. When a subject cannot be verified the run is
	 * skipped as BLOCKED (capability + reason logged), never recorded as a
	 * video of nothing.
	 */
	capabilities?: DemoSubjectCapability[];
	/** Caption rendered under the video on the site. */
	caption: string;
	/**
	 * The demo's designated starting page: the page the clip must START on
	 * and the declared subject is verified on (see `subjectCapabilities.ts`).
	 * Capability resolution checks the subject HERE and never substitutes a
	 * different page as the recording start; absent subject = BLOCKED.
	 */
	designatedPageType?: PageType;
	/**
	 * Extension feature id; drives the emitted `<featureId>.mp4` filename.
	 * `"comfyDefaults"` is the one non-feature clip: the Comfy defaults preset
	 * is a settings action (#512), filed under its own id.
	 */
	featureId: "comfyDefaults" | FeatureKeys;
	/** Scenario stem: unique across scenarios; working file name in `demos/out`. */
	id: string;
	/**
	 * `"video"` (default) records + encodes a clip; `"still"` takes a
	 * viewport screenshot instead — no recordVideo, no 4 s floor, validated
	 * by geometry + a 500 KB budget.
	 */
	kind?: "still" | "video";
	/** Fixture page to stage the demo on. Never `"live"` (see runScenario). */
	pageType: PageType;
	/**
	 * Recording size for this clip: the context viewport and the video frame
	 * alike. Omitted = 1920x1080 (`DEFAULT_RECORD_SIZE` in runScenario.ts);
	 * Playwright scales the page into `recordVideo.size` when they differ, so
	 * the two are always set together.
	 */
	recordSize?: { height: number; width: number };
	/**
	 * Fixture capability requirements passed to `navigateToPageType`, so the
	 * driver picks a fixture that demonstrates them (e.g. videoHistory's
	 * dedicated watch fixture). Empty = first fixture of the page type.
	 */
	requirements?: FixtureCapabilities[];
	/**
	 * Scenario needs the logged-in profile (`playwright/.auth-profile`).
	 * `runScenario` fails it by name when the profile is absent; the CI
	 * dispatch job refuses such inputs (runners never carry the profile).
	 */
	requiresAuth?: boolean;
	/**
	 * Drive the demo and end on a sanity assertion: a feature that failed to
	 * apply must fail the run, never produce a video of nothing.
	 */
	run(page: Page): Promise<void>;
	/**
	 * Optional staging that runs before the trim reference and the fixture
	 * navigation: account state the demo depends on but must not show
	 * (e.g. watching a video to the end so YouTube's history holds the entry
	 * the mark-as-unwatched handler removes). Everything inside `run` lands
	 * in the 4-30 s encoded clip, so slow account prep belongs here.
	 */
	setup?(page: Page): Promise<void>;
	/** Key in the website's `features.generated.ts`; validated by the emit step. */
	siteKey: string;
	/**
	 * Skip the driver's "player must actually run" check (and its gesture).
	 * For scenarios whose mechanism runs on synthetic events the feature
	 * reacts to — shortsAutoScroll dispatches its own timeupdates — a
	 * paused-but-loaded player is enough, and on the shorts fixture a real
	 * `play()` never settles (it used to hang the run forever).
	 */
	skipPlaybackCheck?: boolean;
	/**
	 * Load the real SponsorBlock extension alongside ours for this clip
	 * (fetched on demand into the gitignored playwright-extensions/, the
	 * same download-once path the specs' `sponsorBlock` fixture uses). For
	 * clips that show SponsorBlock's own DOM — today, the duplicate chapter
	 * line half of showFullChapterTitleOnHover.
	 */
	sponsorBlock?: boolean;
};

/**
 * A content subject a scenario needs on screen but cannot conjure itself:
 * the feed/player state the feature acts on (a paygated premium format, a
 * paid-promotion disclosure, member-only tiles, ...). Scenarios only DECLARE
 * the subject by name here (never concrete video ids, channels, or URLs);
 * the demo infra resolves it generically before recording (see
 * `subjectCapabilities.ts`) and reports a named BLOCKED verdict when the
 * current account/pages cannot satisfy it. Distinct from `requirements`
 * in {@link DemoScenario}, which picks WHICH fixture video of a page type
 * demonstrates a player surface: capabilities are about the subject
 * existing at all.
 */
export type DemoSubjectCapability =
	| "communityPostShelf"
	| "continueWatchingPrompt"
	| "membersOnlyTiles"
	| "paidPromotionOverlay"
	| "premiumFormat"
	| "shortsRowInUpNext";

/**
 * All demo clips for ONE extension feature, authored in one file, for
 * features that need setting-specific clips (maintainer direction: one
 * demo file per feature; a setting that gets its own demo lives under
 * `settings`, keyed by its exact config path: the editor suggests valid
 * paths for that feature, so a typo'd or foreign setting cannot be
 * keyed). A feature with exactly one clip annotates that clip directly
 * as {@link DemoScenario} instead; see `docs/DEMOS.md`.
 */
export type FeatureDemo<K extends FeatureKeys = FeatureKeys> = {
	base?: FeatureDemoClip;
	featureId: K;
	settings?: Partial<Record<PrefixedPath<K>, FeatureDemoClip>>;
};

/**
 * One clip inside a feature's demo file: everything except the feature
 * id, which the parent {@link FeatureDemo} supplies on flatten.
 */
export type FeatureDemoClip = Omit<DemoScenario, "featureId">;

/**
 * Normalizes the registry list: plain scenarios pass through unchanged;
 * a feature demo expands to its clips with the feature id stamped on
 * each (the manifest, emitter, and driver only ever see DemoScenario).
 */
export function flattenFeatureDemos(
	demos: readonly (DemoScenario | FeatureDemo)[]
): DemoScenario[] {
	const out: DemoScenario[] = [];
	for (const demo of demos) {
		if ("run" in demo) {
			out.push(demo);
			continue;
		}
		const { base, featureId, settings } = demo;
		if (base) out.push({ ...base, featureId });
		if (settings) {
			for (const clip of Object.values(settings)) out.push({ ...clip, featureId });
		}
	}
	return out;
}
