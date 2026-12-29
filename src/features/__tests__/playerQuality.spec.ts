import type { Page } from "@playwright/test";

import type { YoutubePlayerQualityLevel } from "@/src/features/playerQuality/types";
import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import { metadata } from "@/src/features/playerQuality/index.metadata";
import {
	youtubePlayerQualityLabels,
	youtubePlayerQualityLevels
} from "@/src/features/playerQuality/types";
import { expectCurrentQualityLevelToBeTruthy, expectToStay } from "@/src/utils/_tests/assertions";
import { pageTypeRecord } from "@/src/utils/_tests/constants";
import {
	disableFeature,
	enableFeature,
	expectFeatureSilentOnNonTargetPage,
	setOption
} from "@/src/utils/_tests/features";
import { localeText } from "@/src/utils/_tests/locale";
import { navigateToPageType, spaNavigateToRelatedVideo } from "@/src/utils/_tests/navigation";
import { hoverTooltipText, setCheckbox } from "@/src/utils/_tests/options";
import { getClosestQuality, getValueFromYouTubePlayer, seekTo } from "@/src/utils/_tests/player";
import { resolvePageTypes } from "@/src/utils/_tests/utils";
import { settingsPanelMenuSelector } from "@/src/utils/dom/selectors";
import { lookupItag } from "@/src/utils/player/itagDb";
import {
	expect,
	optionsTest,
	test,
	verifyReEnableCycle,
	verifyReloadPersistence
} from "@/tests/harness";
const { home, live, watch } = pageTypeRecord;
const testPages = resolvePageTypes(metadata.dependencies?.includePages);
// The rendered labels the options-page test drives; they come from the same locale entries the metadata points at.
const enableLabel = localeText("settings.sections.playerQuality.enable.label");
const preferPremiumLabel = localeText(
	"settings.sections.playerQuality.settings.preferPremium.label"
);

export const qualityLevel = "hd2160" as YoutubePlayerQualityLevel;
// Pinned so the expectation the helper computes and the strategy the feature runs with cannot drift apart.
const fallbackStrategy = "lower";
type PositionRead = {
	pageVideoId: Nullable<string>;
	playerVideoId: Nullable<string>;
	time: number;
};

type PositionReadPlayer = HTMLElement & {
	__ytePositionReads?: PositionRead[];
	getCurrentTime?: () => Promise<number>;
	getVideoData?: () => Promise<{ video_id?: string }>;
};
type QualityFormat = { formatId: number; isPremium: boolean; quality: string };
/**
 * Clicks the entry of YouTube's own settings menu whose label starts with `labelPrefix`. Scoped to YouTube's
 * settings popup because the extension renders its own `.ytp-menuitem` rows inside `#yte-feature-menu`.
 */
async function clickPlayerMenuItem(page: Page, labelPrefix: string): Promise<boolean> {
	return page.evaluate(
		({ prefix, root }) => {
			const menu = document.querySelector(root);
			if (!menu) return false;
			const item = Array.from(menu.querySelectorAll<HTMLDivElement>(".ytp-menuitem")).find((el) =>
				el
					.querySelector(".ytp-menuitem-label")
					?.textContent?.trim()
					.toLowerCase()
					.startsWith(prefix.toLowerCase())
			);
			item?.click();
			return !!item;
		},
		{ prefix: labelPrefix, root: settingsPanelMenuSelector }
	);
}
/**
 * Keeps the video muted and playing from now on, across in-page navigations too.
 *
 * A script may only start muted playback, and a player that never started reports a playback quality of
 * "unknown" - which is not a level the feature can enforce anything against, so it would keep retrying until
 * its budget ran out and never record what it applied.
 */
async function keepPlaybackRunning(page: Page): Promise<void> {
	await page.evaluate(() => {
		const resume = () => {
			const video = document.querySelector<HTMLVideoElement>(".html5-main-video");
			if (!video) return;
			video.muted = true;
			if (!video.paused) return;
			void video.play().catch(() => {});
			// After a skipped ad the element alone does not always resume; the player API does.
			const player = document.querySelector("div#movie_player") as unknown as null | {
				mute?: () => void;
				playVideo?: () => void;
			};
			player?.mute?.();
			player?.playVideo?.();
		};
		resume();
		window.setInterval(resume, 250);
	});
}
/**
 * Highest playhead the video reaches in `windowMs`, sampled fast enough to catch a seek the extension performs
 * once and then leaves alone, which a single read could easily land on either side of.
 */
async function peakPlayhead(page: Page, windowMs: number): Promise<number> {
	return page.evaluate(async (ms) => {
		const read = () =>
			document.querySelector<HTMLVideoElement>("video.html5-main-video")?.currentTime ?? 0;
		let peak = 0;
		const until = Date.now() + ms;
		while (Date.now() < until) {
			peak = Math.max(peak, read());
			await new Promise<void>((resolve) => window.setTimeout(resolve, 100));
		}
		return peak;
	}, windowMs);
}
/** The frame rate of the format the player is actually streaming, as recorded in the itag database. */
async function readAppliedFps(page: Page): Promise<Nullable<number>> {
	const formatId = await page.evaluate(() => {
		const player = document.querySelector(
			"div#movie_player"
		) as unknown as Nullable<YouTubePlayerDiv>;
		return player?.getVideoStats?.()?.fmt ?? null;
	});
	if (formatId === null) return null;
	return lookupItag(formatId)?.fps ?? null;
}
/** The reads {@link recordPositionReads} captured, or `null` when the player element it was installed on is gone. */
async function readPositionReads(page: Page): Promise<Nullable<PositionRead[]>> {
	return page.evaluate(
		() => document.querySelector<PositionReadPlayer>("div#movie_player")?.__ytePositionReads ?? null
	);
}
async function readQualityFormats(page: Page): Promise<Nullable<QualityFormat[]>> {
	return page.evaluate(() => {
		const player = document.querySelector(
			"div#movie_player"
		) as unknown as Nullable<YouTubePlayerDiv>;
		if (!player?.getAvailableQualityData) return null;
		return player
			.getAvailableQualityData()
			.map(({ formatId, paygatedQualityDetails, quality }) => ({
				formatId,
				isPremium: !!paygatedQualityDetails,
				quality
			}));
	});
}
/**
 * Wraps the player's `getCurrentTime` so every playback position read taken across a navigation is recorded
 * together with the video the player reported at that moment.
 *
 * Reading a position from a player that still answers for the video being left is what arms the hold with the
 * outgoing video's timestamp; the seek that follows is the reported symptom, but it only lands when no pre-roll
 * cuts the verify task short, whereas the read always happens. The wrapper lives on the player element, which an
 * in-page navigation keeps, so it observes the very navigation it was installed for.
 */
async function recordPositionReads(page: Page): Promise<void> {
	await page.evaluate(() => {
		const player = document.querySelector<PositionReadPlayer>("div#movie_player");
		const originalGetCurrentTime = player?.getCurrentTime;
		const originalGetVideoData = player?.getVideoData;
		if (!player || !originalGetCurrentTime || !originalGetVideoData) {
			throw new Error("the player exposes no getCurrentTime/getVideoData to wrap");
		}
		const reads: PositionRead[] = [];
		player.__ytePositionReads = reads;
		player.getCurrentTime = async () => {
			const time = await originalGetCurrentTime.call(player);
			let playerVideoId: Nullable<string> = null;
			try {
				playerVideoId = (await originalGetVideoData.call(player))?.video_id ?? null;
			} catch {
				playerVideoId = null;
			}
			reads.push({
				pageVideoId: new URL(window.location.href).searchParams.get("v"),
				playerVideoId,
				time
			});
			return time;
		};
	});
}
/** Finds a quality the player offers at more than one frame rate, which is the only case fpsPreference decides. */
function resolveFpsCandidate(formats: QualityFormat[]) {
	const byQuality = new Map<string, number[]>();
	for (const { formatId, quality } of formats) {
		byQuality.set(quality, [...(byQuality.get(quality) ?? []), lookupItag(formatId)?.fps ?? 30]);
	}
	for (const [quality, frameRates] of byQuality) {
		const highestFps = Math.max(...frameRates);
		const lowestFps = Math.min(...frameRates);
		if (highestFps !== lowestFps)
			return { highestFps, lowestFps, quality: quality as YoutubePlayerQualityLevel };
	}
	return null;
}
test.describe("playerQuality", () => {
	const assertOn = async (page: Page) => {
		const closestQuality = await getClosestQuality(page, watch, qualityLevel, fallbackStrategy);
		if (!closestQuality) return;
		await expectCurrentQualityLevelToBeTruthy(page, watch, closestQuality);
	};
	const subject = {
		assertOn,
		setup: async (page: Page) => {
			await setOption(page, "playerQuality.quality", qualityLevel);
			await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		}
	};
	for (const pageType of testPages) {
		test(`should set quality to closest on ${pageType}`, async ({ page }) => {
			await navigateToPageType(page, pageType);
			await setOption(page, "playerQuality.quality", qualityLevel);
			await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
			await enableFeature(page, "playerQuality.enabled");
			const closestQuality = await getClosestQuality(
				page,
				pageType,
				qualityLevel,
				fallbackStrategy
			);
			if (!closestQuality) return; // quality selection not supported (e.g. live stream with only "auto")
			// A live stream only plays the requested level once its next segments arrive at that level.
			await expectCurrentQualityLevelToBeTruthy(page, pageType, closestQuality, {
				timeout: pageType === live ? 30000 : 10000
			});
		});
	}
	// The cases below have no live- or shorts-specific code path: the only page-dependent line is getPlayer's
	// selector, which the closest test above already exercises on every page type. They run on watch only —
	// the live fixture re-crawls the channel and costs up to 120 s per iteration.
	test(`quality should not be set to closest when disabled on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await disableFeature(page, "playerQuality.enabled");
		// Whatever quality YouTube picks on its own says nothing about the feature; the observable signal is
		// data-default-quality, which the feature writes on the player whenever it enforces or restores.
		await expectToStay(
			async () => page.locator("div#movie_player").getAttribute("data-default-quality"),
			null,
			{ page }
		);
	});
	test(`should set quality to hd720 on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playerQuality.quality", "hd720");
		await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		await enableFeature(page, "playerQuality.enabled");
		const closestQuality = await getClosestQuality(page, watch, "hd720", fallbackStrategy);
		if (!closestQuality) return; // quality selection not supported
		await expectCurrentQualityLevelToBeTruthy(page, watch, closestQuality);
	});
	test(`re-applies quality after disable then re-enable on ${watch}`, async ({ page }) => {
		await verifyReEnableCycle(page, watch, "playerQuality", subject);
	});
	test(`persists quality after full page reload on ${watch}`, async ({ page }) => {
		await verifyReloadPersistence(page, watch, "playerQuality", subject);
	});
	test(`restores quality setting after disable on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		const originalQuality = await getValueFromYouTubePlayer(page, "getPlaybackQuality", watch);
		if (!originalQuality) return;
		const supportsSetQuality = await page.evaluate(() => {
			const p = document.querySelector("div#movie_player") as unknown as {
				setPlaybackQuality?: unknown;
			};
			return typeof p?.setPlaybackQuality === "function";
		});
		if (!supportsSetQuality) return;
		await setOption(page, "playerQuality.quality", qualityLevel);
		await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		await enableFeature(page, "playerQuality.enabled");
		const closestQuality = await getClosestQuality(page, watch, qualityLevel, fallbackStrategy);
		if (!closestQuality) return;
		await expectCurrentQualityLevelToBeTruthy(page, watch, closestQuality);
		await disableFeature(page, "playerQuality.enabled");
		// onDisable restores the quality captured before enforcement and records it on the player element,
		// so the restore has to be observed there rather than performed by the test itself. Applying the
		// restored quality has crossed 15s under profiling load, so the attribute gets 30s.
		await expect(
			page.locator(`div#movie_player[data-default-quality="${originalQuality}"]`)
		).toBeAttached({ timeout: 30000 });
		if (originalQuality !== closestQuality) {
			await expect
				.poll(async () => getValueFromYouTubePlayer(page, "getPlaybackQuality", watch), {
					timeout: 10000
				})
				.toBe(originalQuality);
		}
	});
	test("suspends enforcement after a manual quality change on watch", async ({ page }) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playerQuality.quality", "hd720");
		await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		await enableFeature(page, "playerQuality.enabled");
		const closestQuality = await getClosestQuality(page, watch, "hd720", fallbackStrategy);
		if (!closestQuality) return;
		await expectCurrentQualityLevelToBeTruthy(page, watch, closestQuality);
		const availableLevels = await getValueFromYouTubePlayer(
			page,
			"getAvailableQualityLevels",
			watch
		);
		const manualQuality = availableLevels
			?.filter((level) => level !== "auto" && level !== closestQuality)
			.at(-1);
		if (!manualQuality) return;
		// The two calls YouTube makes when a quality is picked from its own menu. They only change what the
		// player has been *asked* to play: getPlaybackQuality() keeps reporting the enforced level until the
		// switch has buffered, and that buffering re-runs enforcement, so this is the case that used to be lost.
		await page.evaluate(async (quality) => {
			const player = document.querySelector("div#movie_player") as unknown as {
				setPlaybackQuality(quality: string): Promise<void>;
				setPlaybackQualityRange(suggested: string, range: string): Promise<void>;
			};
			await player.setPlaybackQualityRange(quality, quality);
			await player.setPlaybackQuality(quality);
		}, manualQuality);
		await expectCurrentQualityLevelToBeTruthy(page, watch, manualQuality);
		// Enforcement used to snap the quality straight back; it must now leave the manual choice alone.
		await expectToStay(
			async () => getValueFromYouTubePlayer(page, "getPlaybackQuality", watch),
			manualQuality,
			{ durationMs: 5000, page }
		);
		// A config change clears the suspension and the configured quality is enforced again.
		await disableFeature(page, "playerQuality.enabled");
		await enableFeature(page, "playerQuality.enabled");
		await expectCurrentQualityLevelToBeTruthy(page, watch, closestQuality);
	});
	test(`applies the configured fps preference when several formats share a quality on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		const formats = await readQualityFormats(page);
		if (!formats) return; // the player exposes no per-format data
		const candidate = resolveFpsCandidate(formats);
		if (!candidate) return; // no quality is offered at more than one frame rate on this video
		await setOption(page, "playerQuality.quality", candidate.quality);
		await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		await setOption(page, "playerQuality.fpsPreference", "higher");
		await enableFeature(page, "playerQuality.enabled");
		await expectCurrentQualityLevelToBeTruthy(page, watch, candidate.quality);
		// getVideoStats().fmt is the format the player actually streams, so it distinguishes two formats that
		// report the same quality level - which getPlaybackQuality() cannot.
		await expect
			.poll(async () => readAppliedFps(page), { timeout: 15000 })
			.toBe(candidate.highestFps);
		// playerQuality has no onConfigChange, so the opposite preference needs a fresh enable to be applied.
		await disableFeature(page, "playerQuality.enabled");
		await setOption(page, "playerQuality.fpsPreference", "lower");
		await enableFeature(page, "playerQuality.enabled");
		await expectCurrentQualityLevelToBeTruthy(page, watch, candidate.quality);
		await expect
			.poll(async () => readAppliedFps(page), { timeout: 15000 })
			.toBe(candidate.lowestFps);
	});
	test(`prefers a premium format when preferPremium is enabled on ${watch}`, async ({ page }) => {
		await navigateToPageType(page, watch);
		const formats = await readQualityFormats(page);
		if (!formats) return;
		// Premium formats only exist for paying accounts, so the case is unreachable on an anonymous profile.
		const premium = formats.find(({ isPremium }) => isPremium);
		if (!premium) return;
		if (!formats.some(({ isPremium, quality }) => quality === premium.quality && !isPremium))
			return;
		await setOption(page, "playerQuality.quality", premium.quality as YoutubePlayerQualityLevel);
		await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		await setOption(page, "playerQuality.preferPremium", true);
		await enableFeature(page, "playerQuality.enabled");
		await expect
			.poll(
				async () =>
					page.evaluate(() => {
						const player = document.querySelector(
							"div#movie_player"
						) as unknown as Nullable<YouTubePlayerDiv>;
						return player?.getVideoStats?.()?.fmt ?? null;
					}),
				{ timeout: 15000 }
			)
			.toBe(premium.formatId);
	});
	test(`re-applies quality after an in-page navigation to another video on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playerQuality.quality", qualityLevel);
		await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		await enableFeature(page, "playerQuality.enabled");
		const closestQuality = await getClosestQuality(page, watch, qualityLevel, fallbackStrategy);
		if (!closestQuality) return;
		await expectCurrentQualityLevelToBeTruthy(page, watch, closestQuality);
		// The apply path records the enforced level on the player; clearing it first means the marker can only
		// come back if onNavigate ran a fresh apply task rather than the enable that happened before.
		await expect(
			page.locator(`div#movie_player[data-default-quality="${closestQuality}"]`)
		).toBeAttached({ timeout: 15000 });
		await page.evaluate(() =>
			document.querySelector("div#movie_player")?.removeAttribute("data-default-quality")
		);
		// Armed before the switch so the next video starts the moment it exists: the retry loop onNavigate begins
		// has a fixed budget, and a player still reporting "unknown" when it expires never gets its level applied.
		await keepPlaybackRunning(page);
		// A genuine in-document navigation is the only path that reaches onNavigate.
		await spaNavigateToRelatedVideo(page);
		const closestQualityAfterNavigation = await getClosestQuality(
			page,
			watch,
			qualityLevel,
			fallbackStrategy
		);
		if (!closestQualityAfterNavigation) return;
		// The marker is the direct evidence that onNavigate ran a fresh apply, and it appears as soon as the
		// level has been requested rather than once the player has finished switching to it.
		await expect(
			page.locator(`div#movie_player[data-default-quality="${closestQualityAfterNavigation}"]`)
		).toBeAttached({ timeout: 30000 });
		// Streaming the requested level takes longer than requesting it, and a 4K level may never finish buffering
		// here, so the level the player itself reports as requested counts as well as the level playing.
		await expect
			.poll(
				async () =>
					page.evaluate(() => {
						const player = document.querySelector("div#movie_player") as unknown as null | {
							getPlaybackQuality?: () => string;
							getPreferredQuality?: () => string;
						};
						return [player?.getPlaybackQuality?.(), player?.getPreferredQuality?.()];
					}),
				{ timeout: 30000 }
			)
			.toContain(closestQualityAfterNavigation);
	});
	test(`does not take the previous video's position as the new video's start on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playerQuality.quality", qualityLevel);
		await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		await enableFeature(page, "playerQuality.enabled");
		const closestQuality = await getClosestQuality(page, watch, qualityLevel, fallbackStrategy);
		if (!closestQuality) return;
		await expectCurrentQualityLevelToBeTruthy(page, watch, closestQuality);
		await recordPositionReads(page);
		// Parked far enough ahead that the incoming video cannot reach it by playing inside the window below, so a
		// position read at that offset can only have come from the video being left.
		const parkedPosition = 60;
		await seekTo(page, parkedPosition);
		await keepPlaybackRunning(page);
		await spaNavigateToRelatedVideo(page);
		// The hold opens on navigation and lasts five seconds, and both the arming read and the seek it can cause
		// land inside it; wait it out before reading what was recorded and sampling the playhead.
		await page.waitForTimeout(6000);
		const reads = await readPositionReads(page);
		expect(reads, "the position recorder went away with the player element").not.toBeNull();
		const recorded = reads ?? [];
		expect(recorded, "no playback position was read across the navigation").not.toEqual([]);
		expect(
			recorded.filter((read) => read.playerVideoId !== read.pageVideoId),
			"a playback position was read from a player that was not on the page's video"
		).toEqual([]);
		expect(await peakPlayhead(page, 6000)).toBeLessThan(parkedPosition / 2);
	});
	test(`suspends enforcement when quality is changed from the player settings menu on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		await setOption(page, "playerQuality.quality", "hd720");
		await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		await enableFeature(page, "playerQuality.enabled");
		const closestQuality = await getClosestQuality(page, watch, "hd720", fallbackStrategy);
		if (!closestQuality) return;
		await expectCurrentQualityLevelToBeTruthy(page, watch, closestQuality);
		const availableLevels = await getValueFromYouTubePlayer(
			page,
			"getAvailableQualityLevels",
			watch
		);
		const manualQuality = availableLevels
			?.filter((level) => level !== "auto" && level !== closestQuality)
			.at(-1);
		if (!manualQuality) return;
		const { [youtubePlayerQualityLevels.indexOf(manualQuality)]: manualLabel } =
			youtubePlayerQualityLabels;
		// Going through YouTube's own menu is what makes the switch observable: it changes the streamed format,
		// which is the signal hasForeignQuality() reads first.
		await page.locator("div#movie_player").hover();
		await page.locator(".ytp-settings-button").click();
		await expect(page.locator(settingsPanelMenuSelector)).toBeVisible();
		expect(await clickPlayerMenuItem(page, "quality")).toBe(true);
		// `.ytp-panel-menu` alone matches YouTube's main panel, YouTube's quality panel and the extension's own
		// `#yte-panel-menu`, so the quality panel has to be addressed through YouTube's settings popup.
		await expect(page.locator(`${settingsPanelMenuSelector} .ytp-quality-menu`)).toBeVisible();
		expect(await clickPlayerMenuItem(page, manualLabel)).toBe(true);
		await expectCurrentQualityLevelToBeTruthy(page, watch, manualQuality);
		// Enforcement must leave the manual choice alone instead of snapping the quality straight back.
		await expectToStay(
			async () => getValueFromYouTubePlayer(page, "getPlaybackQuality", watch),
			manualQuality,
			{ durationMs: 5000, page }
		);
		// A config change clears the suspension and the configured quality is enforced again.
		await disableFeature(page, "playerQuality.enabled");
		await enableFeature(page, "playerQuality.enabled");
		await expectCurrentQualityLevelToBeTruthy(page, watch, closestQuality);
	});
	test(`chooses between several formats of one level by frame rate and premium preference on ${watch}`, async ({
		page
	}) => {
		await navigateToPageType(page, watch);
		// The player only exposes format ids in its quality data to a YouTube Premium account, and the test profile is
		// not one (checked 2026-09-06 on six videos, 60 fps and premium ones included: no entry carried a formatId), so
		// on this profile the choice between formats of one level never runs against the live site. The data is stubbed
		// with real itags: 720p gets 136 at 30 fps and 298 at 60 fps marked premium, 480p a single 135, and the request
		// the feature makes is captured. The real player is asked for the level alone, so playback is not disturbed by a
		// format it does not have.
		const formatsByLevel: Record<string, undefined | { formatId: number; premium: boolean }[]> = {
			hd720: [
				{ formatId: 136, premium: false },
				{ formatId: 298, premium: true }
			],
			large: [{ formatId: 135, premium: false }]
		};
		const stubbed = await page.evaluate(
			({ formatsByLevel }) => {
				type QualityEntry = {
					formatId?: number;
					paygatedQualityDetails?: unknown;
					quality: string;
				};
				type PlayerWithQualityData = HTMLElement & {
					getAvailableQualityData?: () => QualityEntry[];
					setPlaybackQualityRange: (...args: unknown[]) => unknown;
				};
				const player = document.querySelector<PlayerWithQualityData>("div#movie_player");
				if (!player?.getAvailableQualityData) return false;
				const readQualityData = player.getAvailableQualityData.bind(player);
				player.getAvailableQualityData = () =>
					readQualityData().flatMap((entry) => {
						const { [entry.quality]: formats } = formatsByLevel;
						return formats
							? formats.map(({ formatId, premium }) => ({
									...entry,
									formatId,
									paygatedQualityDetails: premium ? {} : undefined
								}))
							: [entry];
					});
				const requests: unknown[][] = [];
				(window as { yteQualityRequests?: unknown[][] }).yteQualityRequests = requests;
				const setRange = player.setPlaybackQualityRange.bind(player);
				player.setPlaybackQualityRange = (...args: unknown[]) => {
					requests.push(args);
					return setRange(args[0], args[1]);
				};
				return true;
			},
			{ formatsByLevel }
		);
		test.skip(!stubbed, "the player exposes no quality data to stub");
		// The format id of the latest request that carried one; the restore on disable asks for the level only.
		const readRequestedFormat = async () =>
			page.evaluate(() => {
				const requests = (window as { yteQualityRequests?: unknown[][] }).yteQualityRequests ?? [];
				return (
					(requests.filter((args) => args.length > 2).at(-1)?.[2] as number | undefined) ?? null
				);
			});
		await setOption(page, "playerQuality.quality", "hd720");
		await setOption(page, "playerQuality.fallbackStrategy", fallbackStrategy);
		await setOption(page, "playerQuality.fpsPreference", "higher");
		await enableFeature(page, "playerQuality.enabled");
		await expect.poll(readRequestedFormat, { timeout: 15000 }).toBe(298);
		// playerQuality has no onConfigChange, so each preference needs a fresh enable to be applied.
		await disableFeature(page, "playerQuality.enabled");
		await setOption(page, "playerQuality.fpsPreference", "lower");
		await enableFeature(page, "playerQuality.enabled");
		await expect.poll(readRequestedFormat, { timeout: 15000 }).toBe(136);
		await disableFeature(page, "playerQuality.enabled");
		await setOption(page, "playerQuality.fpsPreference", "default");
		await setOption(page, "playerQuality.preferPremium", true);
		await enableFeature(page, "playerQuality.enabled");
		// With no frame rate preference the premium format wins; without either preference the order is kept.
		await expect.poll(readRequestedFormat, { timeout: 15000 }).toBe(298);
		await disableFeature(page, "playerQuality.enabled");
		await setOption(page, "playerQuality.preferPremium", false);
		await enableFeature(page, "playerQuality.enabled");
		await expect.poll(readRequestedFormat, { timeout: 15000 }).toBe(136);
		// A level with a single format needs no choosing: that format is requested as it is.
		await disableFeature(page, "playerQuality.enabled");
		await setOption(page, "playerQuality.quality", "large");
		await enableFeature(page, "playerQuality.enabled");
		await expect.poll(readRequestedFormat, { timeout: 15000 }).toBe(135);
	});
});

test(`enabling on ${home}, a non-target page, raises no errors`, async ({ page }) => {
	await expectFeatureSilentOnNonTargetPage(page, "playerQuality.enabled", home);
});
optionsTest.describe("playerQuality options", () => {
	optionsTest("prefer-premium checkbox stays gated by the enable switch", async ({ page }) => {
		const preferPremiumCheckbox = page.getByLabel(preferPremiumLabel, { exact: true });
		const expectedReason = localeText("pages.options.extras.optionDisabled.singular").replace(
			"{{OPTION}}",
			enableLabel
		);
		const reason = async () => hoverTooltipText(page, preferPremiumLabel);
		// Disabled at defaults the gate has to say why, not just grey the box out.
		await expect(preferPremiumCheckbox).toBeDisabled({ timeout: 15000 });
		await expect.poll(reason).toBe(expectedReason);
		await setCheckbox(page, enableLabel, true);
		await expect(preferPremiumCheckbox).toBeEnabled();
		await expect.poll(reason).not.toBe(expectedReason);
		await setCheckbox(page, enableLabel, false);
		await expect(preferPremiumCheckbox).toBeDisabled();
		await expect.poll(reason).toBe(expectedReason);
	});
});
