import type { Nullable } from "@/src/types";

import { createFeature } from "@/src/features/_registry/createFeature";
import { registry } from "@/src/features/_registry/featureRegistry";

import type { StableVolumeMode } from "./types";

import { metadata } from "./index.metadata";

/**
 * The player element carrying YouTube's DRC (dynamic range compression - what the gear menu labels
 * "Stable Volume") preference API. Both methods sit on the element itself, not behind a `getPlayer()`
 * wrapper (probed 2026-12-19: `#movie_player.getDrcUserPreference` / `.setDrcUserPreference`, also on
 * live players). They are declared optional because they are YouTube's, not ours: a player build
 * without them makes the tasks below retry to their budget and stop, never throw.
 */
type StableVolumePlayer = HTMLElement & {
	getDrcUserPreference?: () => unknown;
	setDrcUserPreference?: (preference: number) => void;
};

/**
 * The preference the user had before the feature's first flip, restored when the feature switches
 * off. Captured per document, the way automaticallyDisableAmbientMode remembers its state: a full
 * page load starts a new document, so a disable after a reload restores whatever the reload found -
 * which the feature itself may already have written. `null` means "not captured yet", and a restore
 * from it is a no-op. That reload limitation stands because this cannot be persisted: the
 * feature-state API rejects the `stableVolume` id (its closed state map has no entry for the
 * feature, checked 2026-12-22).
 */
let originalPreference: Nullable<number> = null;

/** The stored DRC preference as 0 (off) or 1 (on); null while the player has not read one yet. */
export function normalizePreference(raw: unknown): Nullable<number> {
	if (raw === 0 || raw === 1) return raw;
	if (raw === true || raw === "1") return 1;
	if (raw === false || raw === "0") return 0;
	return null;
}

/**
 * The `yt-player-drc-pref` entry the storage fallback restores, or null when nothing was captured
 * and no write may happen at all. The shape is the one the gear-menu toggle itself writes (probed
 * 2026-12-19: `{"data":"0"}` / `{"data":"1"}`), so the fallback writes exactly what a menu click
 * would have left; nothing beyond `data` is ever invented here.
 */
export function serializeDrcPreference(preference: Nullable<number>): Nullable<string> {
	if (preference === null) return null;
	return JSON.stringify({ data: String(preference) });
}

/** The watch/live player with a usable DRC preference API, or null until one is up. */
function getStableVolumePlayer(): Nullable<StableVolumePlayer> {
	const player = document.querySelector<StableVolumePlayer>("#movie_player");
	if (
		!player ||
		typeof player.getDrcUserPreference !== "function" ||
		typeof player.setDrcUserPreference !== "function"
	) {
		return null;
	}
	return player;
}

/**
 * The task playerRetry runs until it reports done: read the player's preference, remember what the
 * user had the first time the feature is about to change it, write the desired state and confirm the
 * read-back. The write is the same setter YouTube's own gear-menu toggle drives (probed: the menu
 * click and `setDrcUserPreference(0|1)` leave identical state - the preference, the
 * `yt-player-drc-pref` entry `{"data":"0"}` / `{"data":"1"}` the menu itself writes, and the menu's
 * checkbox after the next rebuild), so no gear-menu automation is needed.
 */
function makeForceTask(desired: 0 | 1): () => boolean {
	return () => {
		const player = getStableVolumePlayer();
		if (!player) return false;
		let current: Nullable<number>;
		try {
			current = normalizePreference(player.getDrcUserPreference?.());
		} catch {
			return false;
		}
		// A player that has not read a preference yet answers with neither 0 nor 1; a later attempt
		// reads it once the player has booted far enough to answer.
		if (current === null) return false;
		if (current === desired) return true;
		originalPreference ??= current;
		try {
			player.setDrcUserPreference?.(desired);
			return normalizePreference(player.getDrcUserPreference?.()) === desired;
		} catch {
			return false;
		}
	};
}

/**
 * Puts back what the user had before the feature's first flip. A player that is not up yet keeps the
 * task retrying; with nothing captured the task is done at once, so a feature that never changed
 * anything never touches the preference on disable. When no player answers at all (the teardown
 * landed off the watch/live page), the documented `yt-player-drc-pref` storage entry is written
 * instead: it is shared across every youtube.com page and is the exact state the player setter (and
 * the gear-menu toggle) leaves behind, so the next page load boots on the restored value either way.
 */
function makeRestoreTask(): () => boolean {
	return () => {
		if (originalPreference === null) return true;
		const player = getStableVolumePlayer();
		if (!player) {
			// Storage fallback for a page with no player to run the setter. Only the captured value
			// is ever written, and only in the shape the probe recorded - nothing else about this
			// YouTube-owned entry is known, so nothing else is invented.
			const entry = serializeDrcPreference(originalPreference);
			// The early return above already covers "nothing captured"; the helper keeps that
			// no-write contract testable on its own.
			if (entry === null) return true;
			try {
				localStorage.setItem("yt-player-drc-pref", entry);
				originalPreference = null;
				return true;
			} catch {
				return false;
			}
		}
		try {
			player.setDrcUserPreference?.(originalPreference);
			const restored = normalizePreference(player.getDrcUserPreference?.()) === originalPreference;
			if (restored) originalPreference = null;
			return restored;
		} catch {
			return false;
		}
	};
}

function queueForce(mode: StableVolumeMode): void {
	const desired: 0 | 1 = mode === "on" ? 1 : 0;
	void registry.playerRetry(metadata.id, [makeForceTask(desired)], ["forceStableVolume"], {
		interval: 500,
		maxAttempts: 20,
		pageTypes: ["watch", "live"],
		waitForLoaded: true
	});
}

export default createFeature({
	...metadata,
	onConfigChange: (config) => {
		// A mode change while enabled re-forces under the new target; enabled=false is onDisable's
		// branch and runs right after this hook.
		if (config.enabled) queueForce(config.mode);
	},
	onDisable: () => {
		// skipPageGate: the restore must run from whatever page the teardown landed on. The
		// watch/live gate used to swallow it when navigation reclassified the page first (or when
		// the toggle came from the options page), silently leaving the forced preference in
		// YouTube's storage; the task's storage fallback covers pages where no player answers.
		void registry.playerRetry(metadata.id, [makeRestoreTask()], ["restoreStableVolume"], {
			interval: 500,
			maxAttempts: 20,
			skipPageGate: true,
			waitForLoaded: true
		});
	},
	onEnable: (config) => {
		queueForce(config.mode);
	},
	onNavigate: (config) => {
		queueForce(config.mode);
	}
});
