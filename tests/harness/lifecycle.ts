import type { Page } from "@playwright/test";

import type { PageType } from "@/src/features/_registry/types";

import { hasAuthState } from "@/src/utils/_tests/auth";
import { disableFeature, enableFeature, loadDefaultConfig } from "@/src/utils/_tests/features";
import {
	navigateToLiveOrSkip,
	navigateToPageType,
	reloadPage
} from "@/src/utils/_tests/navigation";
import { getValueFromYouTubePlayer } from "@/src/utils/_tests/player";
import { loginRequiredPages } from "@/src/utils/_tests/utils";
import { expect, test } from "@/tests/harness";

/**
 * The suite-wide lifecycle battery: one implementation of "an enabled feature survives reload, SPA
 * navigation, and a disable/re-enable cycle" (issue #1479) instead of one copy per spec. Specs keep
 * their own test wrappers, titles and iteration, and collapse each body to a call here; what only a
 * spec knows - its enable sequence, its observable, its navigation choice - comes in as arguments,
 * while the sequence, the waits and the reload idiom live in this one module, so a timing fix lands
 * once instead of forty-six times.
 *
 * Tests are declared in the calling spec on purpose: Playwright attributes a test() to the file it
 * is called from, and a generator function here would file every battery test under this module,
 * breaking single-spec runs (`playwright test path/to/spec.ts`).
 */
export type LifecycleSubject = {
	/** Its observable while it should be off (defaults, after disable, non-target). */
	assertOff?: (page: Page) => Promise<void>;
	/** The feature's observable while it should be on. */
	assertOn?: (page: Page) => Promise<void>;
	/** Turns it off; defaults to disabling `${featureId}.enabled`. */
	disable?: (page: Page) => Promise<void>;
	/** Turns the feature on; defaults to enabling `${featureId}.enabled`. */
	enable?: (page: Page) => Promise<void>;
	/**
	 * Fixture capability requirements for the initial navigation, so the step lands on the same
	 * fixture the spec always navigated to (e.g. ["playlistManagementButtons"] picks the playlist
	 * that offers those rows rather than the first playlist in the table).
	 */
	requirements?: import("@/src/utils/_tests/capabilities").FixtureCapabilities[];
	/** Per-test setup after the initial navigation: option values, timeouts, prerequisites. */
	setup?: (page: Page, pageType: PageType) => Promise<void>;
};

/** A subject whose enable and disable sequences are mandatory: the persistence sweep drives multi-key batches. */
export type ToggleSubject = LifecycleSubject &
	Required<Pick<LifecycleSubject, "disable" | "enable">>;

/** The initial navigation a lifecycle test makes: the live page hunts a stream (or skips), everything else loads its fixture. */
export async function enterPage(
	page: Page,
	pageType: PageType,
	requirements?: import("@/src/utils/_tests/capabilities").FixtureCapabilities[]
): Promise<void> {
	if (pageType === "live") {
		// A requirements-carrying live entry hunts for a stream demonstrating them (and fails
		// when none is on air, as the spec always did); without requirements the live page
		// skips when the channel has nothing on air.
		if (requirements?.length) {
			await navigateToPageType(page, pageType, requirements);
			return;
		}
		await navigateToLiveOrSkip(page);
		return;
	}
	await navigateToPageType(page, pageType, requirements ?? []);
}

/**
 * The one reload idiom: a raw reload then a full re-settle through navigateToPageType (which
 * self-heals a redirect back onto the fixture), except on live, where renavigating would hunt a
 * different stream and discard the reloaded document - reloadPage keeps the same stream.
 * The non-live path also lets the player position hold still before returning: logged-in YouTube
 * resumes and syncs currentTime after the navigation (server-side resume sync and buffering behind
 * the higher-quality load), and a measurement taken before it stops moving reads a position that was
 * never the video's settled one - observed as sub-second false drift. The wait is bounded (~10 s),
 * never fails a test on its own, and on expiry the reload proceeds exactly as it always did.
 */
export async function reloadAndSettle(
	page: Page,
	pageType: PageType,
	requirements?: import("@/src/utils/_tests/capabilities").FixtureCapabilities[]
): Promise<void> {
	if (pageType === "live") {
		await reloadPage(page, pageType);
		return;
	}
	await page.reload();
	// The requirements ride the renavigate too: without them the fixture table picks its first
	// entry, which is not necessarily the page the spec loaded before the reload.
	await navigateToPageType(page, pageType, requirements ?? []);
	// Settled is two reads a second apart agreeing. A player that reports no time yet (absent
	// early after navigation is normal) counts as unsettled and keeps consuming the same budget.
	let previous: null | number = null;
	for (let attempt = 0; attempt < 10; attempt++) {
		const current = await getValueFromYouTubePlayer(page, "getCurrentTime", pageType);
		const readable = typeof current === "number" ? current : null;
		if (readable !== null && readable === previous) break;
		previous = readable;
		await page.waitForTimeout(1000);
	}
}

/** Loads the page and checks the feature's off-state observable. */
export async function verifyDefaults(
	page: Page,
	pageType: PageType,
	subject: LifecycleSubject
): Promise<void> {
	await enterPage(page, pageType, subject.requirements);
	await subject.setup?.(page, pageType);
	if (subject.assertOff) await subject.assertOff(page);
}

/** Loads the page at defaults and lets the observation window run; the harness asserts no extension errors. */
export async function verifyLoadsAtDefaults(page: Page, pageType: PageType): Promise<void> {
	test.skip(!hasAuthState() && loginRequiredPages.includes(pageType), `${pageType} requires login`);
	await enterPage(page, pageType);
	await page.waitForTimeout(2000);
}

/** Enable, observe, SPA-navigate through the spec's chosen helper, observe again. */
export async function verifyNavigationPersistence(
	page: Page,
	pageType: PageType,
	featureId: string,
	subject: LifecycleSubject,
	navigate: (page: Page, pageType: PageType) => Promise<void>
): Promise<void> {
	const { enable } = subjectFor(subject, featureId);
	await enterPage(page, pageType, subject.requirements);
	await subject.setup?.(page, pageType);
	await enable(page);
	await expectOn(subject, page);
	await navigate(page, pageType);
	await expectOn(subject, page);
}

/** Enable on a page the feature does not target; it must stay quiet (and the harness asserts no errors). */
export async function verifyNonTargetSilence(
	page: Page,
	nonTargetPage: PageType,
	featureId: string,
	subject: LifecycleSubject = {}
): Promise<void> {
	const { enable } = subjectFor(subject, featureId);
	await navigateToPageType(page, nonTargetPage);
	await subject.setup?.(page, nonTargetPage);
	await enable(page);
	if (subject.assertOff) await subject.assertOff(page);
	else await page.waitForTimeout(2000);
}

/**
 * The full persistence contract the registry-wide sweep exercises: enable (then enable again for
 * idempotency), full reload, SPA navigation, disable (then disable again), asserting the observable
 * after every step. The batch battery and its isolated per-feature triage fallback share this one
 * implementation; the sweep keeps its batching and retry structure around it.
 */
export async function verifyPersistenceCycle(
	page: Page,
	pageType: PageType,
	subject: ToggleSubject,
	navigate: (page: Page, pageType: PageType) => Promise<void>
): Promise<void> {
	await enterPage(page, pageType, subject.requirements);
	await subject.setup?.(page, pageType);
	await subject.enable(page);
	await expectOn(subject, page);
	await subject.enable(page);
	await expectOn(subject, page);
	await reloadAndSettle(page, pageType, subject.requirements);
	await expectOn(subject, page);
	await navigate(page, pageType);
	await expectOn(subject, page);
	await subject.disable(page);
	if (subject.assertOff) await subject.assertOff(page);
	await subject.disable(page);
	if (subject.assertOff) await subject.assertOff(page);
}

/** Enable, observe, disable, observe off, re-enable, observe on again. */
export async function verifyReEnableCycle(
	page: Page,
	pageType: PageType,
	featureId: string,
	subject: LifecycleSubject
): Promise<void> {
	const { disable, enable } = subjectFor(subject, featureId);
	await enterPage(page, pageType, subject.requirements);
	await subject.setup?.(page, pageType);
	await enable(page);
	await expectOn(subject, page);
	await disable(page);
	if (subject.assertOff) await subject.assertOff(page);
	await enable(page);
	await expectOn(subject, page);
}

/** Enable, observe, full reload, observe again. */
export async function verifyReloadPersistence(
	page: Page,
	pageType: PageType,
	featureId: string,
	subject: LifecycleSubject
): Promise<void> {
	const { enable } = subjectFor(subject, featureId);
	await enterPage(page, pageType, subject.requirements);
	await subject.setup?.(page, pageType);
	await enable(page);
	await expectOn(subject, page);
	await reloadAndSettle(page, pageType, subject.requirements);
	await expectOn(subject, page);
}

/** The shipped defaults disable the feature. */
export async function verifyShippedDefaults(featureId: string): Promise<void> {
	expect(await loadDefaultConfig()).toMatchObject({ [featureId]: { enabled: false } });
}

/**
 * The config path that actually switches a feature on and off, read off its shipped defaults.
 *
 * `${featureId}.enabled` exists only for features whose config carries a top-level `enabled`.
 * Button-only features keep their switch under `button.enabled`, and writing the top-level path
 * there would invent a key no schema declares: `resolveEnabled` reads that phantom key before
 * anything nested, so the feature's state flips while placement — which gates every button on the
 * real `button.enabled` — never does. The observable failures are the cluster's two shapes: the
 * first attach never happens (state on, button gate off), or, for a spec that enables through the
 * real key, the disable's phantom write poisons `resolveEnabled` and the re-enable's identical
 * real writes are acknowledged without a reconcile, so nothing re-attaches. Features whose
 * defaults carry neither key keep the historical path.
 */
async function enabledKey(featureId: string): Promise<Parameters<typeof enableFeature>[1]> {
	const defaults = (await loadDefaultConfig()) as unknown as Record<string, unknown>;
	const { [featureId]: config } = defaults;
	if (config && typeof config === "object") {
		const { button, enabled } = config as { button?: { enabled?: unknown }; enabled?: unknown };
		if (typeof enabled === "boolean")
			return `${featureId}.enabled` as Parameters<typeof enableFeature>[1];
		if (typeof button?.enabled === "boolean")
			return `${featureId}.button.enabled` as Parameters<typeof enableFeature>[1];
	}
	return `${featureId}.enabled` as Parameters<typeof enableFeature>[1];
}

async function expectOn(subject: LifecycleSubject, page: Page): Promise<void> {
	if (subject.assertOn) await subject.assertOn(page);
}

function subjectFor(
	subject: LifecycleSubject,
	featureId: string
): LifecycleSubject & Required<Pick<LifecycleSubject, "disable" | "enable">> {
	return {
		...subject,
		disable: subject.disable ?? (async (page) => disableFeature(page, await enabledKey(featureId))),
		enable: subject.enable ?? (async (page) => enableFeature(page, await enabledKey(featureId)))
	};
}
