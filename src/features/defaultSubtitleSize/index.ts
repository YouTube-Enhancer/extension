import type { YouTubePlayerDiv } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";
import { captionsAvailable } from "@/src/utils/dom/captions";
import { playerShowsPageVideo } from "@/src/utils/dom/player";

import type { DefaultSubtitleSize } from "./types";

import { metadata } from "./index.metadata";

const FEATURE_ID = "defaultSubtitleSize";

/**
 * Mechanism (probed 2026-12-29 against the live player, fresh signed-out profiles):
 *
 * - YouTube has no usable player-API setter for the caption font size. `getOptions("captions")`
 *   lists a `fontSize` option, but `setOption("captions", "fontSize", v)` never changes the
 *   Subtitles/CC -> Options -> Font size menu state or its persisted value, and
 *   `setOption("captions", "displaySettings", {...})` is a silent no-op that writes nothing.
 * - What the menu itself persists is the localStorage key below, in a `yt-player` envelope
 *   (`{data: "<json>", expiration, creation}`, 30-day expiry as YouTube writes it). Choosing a
 *   size in the menu writes `{"fontSizeIncrement": N}` inside `data`, and later caption loads
 *   (reload, CC toggle, captions-module reload) read it back and show that size checked.
 *   A raw unwrapped write is ignored; the envelope is required.
 * - The menu percent maps to the increment linearly: 50%=-2, 75%=-1, 100%=0, 150%=1, 200%=2,
 *   300%=3, 400%=4 (probed by clicking every menu item and reading the key back; each step
 *   renders 25% of the 100% size larger).
 *
 * So applying the feature is writing that envelope (preserving any other display-setting keys
 * already inside it, e.g. a custom font color). When captions are already on for the current
 * video, a live change additionally calls the captions module's fontSize option with the
 * numeric increment: read from the module source (Dec 2026), its setter clamps the increment
 * to -2..4 and runs the same display-settings apply the Font size menu click uses, so the
 * rendered captions resize immediately with no menu opened at all (earlier probes calling it
 * a no-op passed 200 / "200%", which clamp or NaN-break in that setter). A real-Chrome
 * recording showed the reload + CC toggle cycle alone updates the menu's checked state but
 * NOT the rendered size, so that cycle remains only as the fallback when the option path
 * cannot run (ad showing, no player API). When captions are off the write alone is enough:
 * the module picks the size up the next time captions load.
 * This runs only on enable / config change / navigation: a size the user picks mid-video is
 * never fought, it just stops being the forced default from the next video on.
 */
const DISPLAY_SETTINGS_STORAGE_KEY = "yt-player-caption-display-settings";
const ENVELOPE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const incrementBySize: Record<DefaultSubtitleSize, number> = {
	"50%": -2,
	"75%": -1,
	"100%": 0,
	"150%": 1,
	"200%": 2,
	"300%": 3,
	"400%": 4
};

/**
 * Captions-module reload stages for one apply run. Stage 0 unloads the module; stage 1 waits a
 * couple of retry ticks (probed: an immediate load in the same tick does not re-read the
 * settings, a load ~1 s later does) and loads it again; stage 2 lets it settle then toggles
 * captions off; stage 3 toggles them back on (the reload alone re-reads the settings for the
 * menu, but rendered captions in a real player can keep the old size until a CC toggle -
 * Dec 2026 user report) and finishes once they report on again.
 */
let reloadStage = 0;
let reloadStageAttempts = 0;
/**
 * Set between our unload and our load of the captions module. A newer apply supersedes the
 * running retry (and with it this state machine) mid-sequence: without this flag the new run
 * would read the button's off state, conclude the user has captions off, and never load the
 * module again — captions would stay gone until the user toggles them. While it is set, a new
 * run resumes at the load step instead, and stage 2 puts captions back on because they were on
 * when the module was unloaded.
 */
let captionsModuleUnloadedByUs = false;
/**
 * Whether the stage-3 CC toggle back on has been clicked in the current apply run. Stage 2
 * toggles captions off after the module reload and stage 3 on again: the module reload alone
 * re-reads the persisted size for the settings menu, but a real player's rendered captions
 * can keep the pre-reload size until captions toggle (Dec 2026 user report: live change had
 * no visible effect until refresh, while the menu already showed the new size).
 */
let captionsRetoggledOn = false;
/** Completed-apply generation: a newer apply supersedes an in-flight menu automation run. */
let applyGeneration = 0;
function applySize(size: DefaultSubtitleSize): void {
	writeFontSizeIncrement(size);
	reloadStage = 0;
	reloadStageAttempts = 0;
	captionsRetoggledOn = false;
	const generation = ++applyGeneration;
	// Live path first (the fontSize option updates the module's rendered size directly); the reload cycle below
	// remains the fallback for when the option path cannot run (ad, captions off, miss).
	void applySizeViaPlayerOption(incrementBySize[size], generation).then((applied) => {
		if (!applied && generation === applyGeneration) startReloadRetry();
		return undefined;
	});
}

/**
 * Applies the size live through the captions module's own fontSize option: the setter
 * (verified in the module source, Dec 2026) takes the numeric increment, clamps it to
 * -2..4, and runs the same display-settings apply the Font size menu click uses - so the
 * rendered captions resize immediately with no menu opened at all. Earlier probes that
 * called this a no-op passed 200 / "200%", which clamp to the maximum or NaN-break in
 * the setter, hence "nothing happened" at those values.
 */
async function applySizeViaPlayerOption(increment: number, generation: number): Promise<boolean> {
	const playerContainer = document.querySelector<YouTubePlayerDiv>("div#movie_player");
	const subtitlesButton = document.querySelector<HTMLButtonElement>("button.ytp-subtitles-button");
	if (!playerContainer || !subtitlesButton) return false;
	if (playerContainer.classList.contains("ad-showing")) return false;
	if (!(await playerShowsPageVideo(playerContainer))) return false;
	if (generation !== applyGeneration) return false;
	if (!captionsAvailable(playerContainer, subtitlesButton)) return false;
	if (subtitlesButton.getAttribute("aria-pressed") !== "true") return false;
	try {
		await playerContainer.setOption?.("captions", "fontSize", increment);
		return true;
	} catch {
		return false;
	}
}

async function reloadCaptionsModuleTask(): Promise<boolean> {
	const playerContainer = document.querySelector<YouTubePlayerDiv>("div#movie_player");
	const subtitlesButton = document.querySelector<HTMLButtonElement>("button.ytp-subtitles-button");
	if (!playerContainer || !subtitlesButton) return false;
	if (playerContainer.classList.contains("ad-showing")) return false;
	if (!(await playerShowsPageVideo(playerContainer))) return false;
	if (reloadStage === 0) {
		if (captionsModuleUnloadedByUs) {
			// A superseded run unloaded the module and never loaded it back; resume there
			// rather than treating the resulting off state as the user's captions choice.
			reloadStage = 1;
			reloadStageAttempts = 0;
			return false;
		}
		// Before the first unload the module state is the page's own; captions the user has off
		// must stay off, and the stored size applies whenever they next turn captions on.
		if (!captionsAvailable(playerContainer, subtitlesButton)) return false;
		if (subtitlesButton.getAttribute("aria-pressed") !== "true") return true;
		playerContainer.unloadModule("captions");
		captionsModuleUnloadedByUs = true;
		reloadStage = 1;
		reloadStageAttempts = 0;
		return false;
	}
	if (reloadStage === 1) {
		reloadStageAttempts++;
		if (reloadStageAttempts < 2) return false;
		playerContainer.loadModule("captions");
		captionsModuleUnloadedByUs = false;
		reloadStage = 2;
		reloadStageAttempts = 0;
		return false;
	}
	if (reloadStage === 3) return reloadCaptionsModuleTaskStage3(subtitlesButton);
	reloadStageAttempts++;
	// Let the reloaded module settle, then toggle captions off (stage 3 turns them back on):
	// the toggle is what makes a real player re-read the persisted size for rendering, not
	// just for the settings menu (see captionsRetoggledOn). If the reload already dropped
	// captions, there is nothing to toggle off - stage 3 simply turns them back on, restoring
	// the user's state, not changing it.
	if (reloadStageAttempts < 2) return false;
	if (subtitlesButton.getAttribute("aria-pressed") === "true") subtitlesButton.click();
	reloadStage = 3;
	reloadStageAttempts = 0;
	return false;
}

function reloadCaptionsModuleTaskStage3(subtitlesButton: HTMLButtonElement): boolean {
	reloadStageAttempts++;
	const pressed = subtitlesButton.getAttribute("aria-pressed") === "true";
	if (pressed && captionsRetoggledOn) return true;
	// Click on after the module has had time to come back; if YouTube drops a click, later
	// attempts click again (spaced, so a slow reflection of the previous click is not toggled
	// straight back off).
	if (!pressed && reloadStageAttempts >= 2 && reloadStageAttempts % 2 === 0) {
		subtitlesButton.click();
		captionsRetoggledOn = true;
	}
	return pressed && captionsRetoggledOn;
}

/**
 * Starts the captions-module reload retry (the fallback live path, and the only path needed
 * when captions are off). An ad can run for the better part of a minute before captions are
 * usable; the attempts have to outlast it, like the auto-captions features' retries. The
 * budget is minutes, not the auto-captions features' 60 s: when the size is changed from the
 * options page while this tab sits in the background, timer throttling can starve the retry
 * past a 60 s wall-clock budget and the apply silently never lands until the next refresh
 * writes it again (Dec 2026 user report). With minutes of budget it completes on return.
 */
function startReloadRetry(): void {
	void registry.playerRetry(FEATURE_ID, [reloadCaptionsModuleTask], ["reloadCaptionsModule"], {
		interval: 500,
		maxAttempts: 600,
		overallTimeout: 300_000,
		waitForLoaded: true
	});
}

function writeFontSizeIncrement(size: DefaultSubtitleSize): void {
	try {
		let displaySettings: Record<string, unknown> = {};
		const existing = localStorage.getItem(DISPLAY_SETTINGS_STORAGE_KEY);
		if (existing) {
			try {
				const envelope: unknown = JSON.parse(existing);
				if (envelope !== null && typeof envelope === "object") {
					const { data: rawData } = envelope as { data?: unknown };
					if (typeof rawData === "string") {
						const parsed: unknown = JSON.parse(rawData);
						if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
							displaySettings = parsed as Record<string, unknown>;
						}
					}
				}
			} catch {
				// An unreadable stored value has nothing worth preserving; start from just the size.
				displaySettings = {};
			}
		}
		Object.assign(displaySettings, { fontSizeIncrement: incrementBySize[size] });
		const now = Date.now();
		localStorage.setItem(
			DISPLAY_SETTINGS_STORAGE_KEY,
			JSON.stringify({
				creation: now,
				data: JSON.stringify(displaySettings),
				expiration: now + ENVELOPE_TTL_MS
			})
		);
	} catch {
		// Storage can be unavailable (blocked/full); without it there is no supported way to
		// persist the size, so the apply simply does not take effect instead of throwing.
	}
}

export default createFeature({
	...metadata,
	onConfigChange: (config) => {
		applySize(config.size);
	},
	onDisable: () => {
		// Deliberately no reset: turning the feature off must not change the user's captions.
		// Whatever size YouTube currently shows (the forced default, or one the user picked
		// since) simply stops being overwritten from the next video on. In-flight retries are
		// cancelled by the lifecycle before onDisable runs.
	},
	onEnable: (config) => {
		applySize(config.size);
	},
	onNavigate: (config) => {
		applySize(config.size);
	}
});
