import type {
	AnyFeatureBase,
	FeatureKeys,
	FeatureKeysWithState
} from "@/src/features/_registry/types";
import type { PlacementOutcome } from "@/src/features/buttonController/buttonPlacement";
import type { configuration, Nullable } from "@/src/types";

import { metadataRegistry } from "@/src/features/_registry/featureMetadataRegistry";
import { featureNavigationManager } from "@/src/features/_registry/featureNavigationManager";
import { runColdLoadEnablement } from "@/src/features/_registry/featureNavigationPipeline";
import {
	buttonPlacement,
	placementNeedsRecheck
} from "@/src/features/buttonController/buttonPlacement";
import { applyFeatureConfig, getConfig, getConfigOr } from "@/src/ui/configProvider";
import { deepEqual } from "@/src/utils/deepEqual";
import {
	subscribeToDomMutations,
	type UnsubscribeFromDomMutations
} from "@/src/utils/dom/observers/domMutationBus";
import { readinessSelectors } from "@/src/utils/dom/readiness";

import type { FeatureLifecycleManager } from "./featureLifecycleManager";
import type { FeatureRegistry } from "./featureRegistry";

import { FeatureManagerBase } from "./featureManagerBase";
import { resolveEnabled } from "./featureRegistryCore";

/** One queued request per op kind; the config-change slot is last-write-wins on its own. */
type PendingOps = {
	configChange?: {
		config: configuration[FeatureKeys];
		feature: AnyFeatureBase;
	};
	/**
	 * Ordered, not last-write-wins as a whole: a request for the same `enabled` value replaces
	 * the newest entry (a config-only re-request stays single-slot), while a flip appends so
	 * neither leg of a disable->enable pair is dropped. Overwriting the slot dropped the first
	 * leg, the replay resolved "no change", and neither onDisable nor onEnable ran - the
	 * playlistLength failure mode that f8793a4b works around per feature.
	 */
	update?: {
		config: configuration[FeatureKeys];
		enabled: boolean;
		/** The queued request's own options; the replay must not inherit the in-flight call's. */
		options?: UpdateFeatureEnabledStateOptions;
	}[];
};

/**
 * Cap on consecutive outcome-driven placement rechecks per feature. A deferred button whose
 * condition never becomes true (openTranscriptButton on a video with no transcript section)
 * would otherwise re-run its placement pass, `shouldRender` wait included, every 3s for the
 * whole page session. Ten rechecks (~30s) cover the late-render case the deferral exists for;
 * anything later re-arms via a fresh pass (navigation, config change, controls rebind).
 */
const MAX_PLACEMENT_RECHECKS = 10;

type PhaseOneTransition = {
	canEnable: boolean;
	config: configuration[FeatureKeys];
	feature: AnyFeatureBase;
	/** False once lifecycle has run (Phase 2 or a concurrent full update). */
	lifecyclePending: boolean;
	prevEnabled: boolean;
};

type UpdateFeatureEnabledStateOptions = {
	skipButtons?: boolean;
	/**
	 * Defer lifecycle to a later phase (navigation pipeline places buttons once after
	 * onNavigate; cold load records the transition and runs hooks in a second pass).
	 */
	skipLifecycle?: boolean;
};

export class FeatureOrchestrator extends FeatureManagerBase {
	/** Debounce handle for the placement rebind that follows a player-controls re-render. */
	private controlsRebindTimer: Nullable<ReturnType<typeof setTimeout>> = null;
	private controlsRebindUnsubscribe: Nullable<UnsubscribeFromDomMutations> = null;
	private featureEnabledState = new Map<FeatureKeys, boolean>();
	/**
	 * The newest request per op kind that arrived for a feature while work on it was in flight.
	 * Update and config-change ops keep separate slots so reconcileFeature's paired queueing - a
	 * config change, then an update - cannot let the second drop the first. The config-change
	 * slot is last-write-wins; the update slot is an ordered array whose entries coalesce only
	 * in the same direction (see PendingOps.update), so a disable->enable flip queued behind an
	 * in-flight update replays both legs in order instead of the enable silently dropping the
	 * disable. The queued op runs as soon as the in-flight work finishes; dropping it lost
	 * settings changed while the page, or a navigation, was still being set up.
	 */
	private pendingUpdates = new Map<FeatureKeys, PendingOps>();
	/**
	 * Transitions recorded when lifecycle is deferred (skipLifecycle). A later pass runs only
	 * the hooks for these so enable/disable is not executed twice.
	 */
	private phaseOneTransitions = new Map<FeatureKeys, PhaseOneTransition>();
	/** Consecutive deferred rechecks scheduled per feature; the chain stops at MAX_PLACEMENT_RECHECKS. */
	private placementRecheckAttempts = new Map<FeatureKeys, number>();
	/** One deferred placement recheck timer per feature; replaced on re-schedule, cleared on disable/nav. */
	private placementRechecks = new Map<FeatureKeys, ReturnType<typeof setTimeout>>();
	private sortedFeaturesCache: Nullable<AnyFeatureBase[]> = null;
	private sortedFeaturesCacheDirty = true;
	/**
	 * Per-feature in-flight flag for lifecycle work. A plain flag, not reentrant: it is always
	 * released before a queued op replays (see replayPendingOps).
	 */
	private updatingFeatures = new Set<FeatureKeys>();

	constructor(
		private registry: FeatureRegistry,
		private lifecycle: FeatureLifecycleManager
	) {
		super();
	}

	/** Clear every deferred placement recheck (navigation, page teardown). */
	cancelAllPlacementRechecks(): void {
		for (const timer of this.placementRechecks.values()) {
			clearTimeout(timer);
		}
		this.placementRechecks.clear();
		this.placementRecheckAttempts.clear();
	}

	async disableAll() {
		try {
			this.cancelAllPlacementRechecks();
			for (const feature of this.getFeaturesSortedByPriority()) {
				const currentEnabled = this.featureEnabledState.get(feature.id) ?? false;
				const config = getConfigOr(feature.id, feature.defaults);
				if (!currentEnabled) continue;
				await this.updateFeatureEnabledState(feature.id, false, config);
			}
			this.perf.logSummary("disableAll");
		} catch (error) {
			console.error(`Error in disableAll`, error);
		}
	}

	/**
	 * Enable registered features that match the current page gate and are not enabled yet.
	 * Button features are placed first in one priority-ordered batch (readiness once, then
	 * feature by feature so same-feature buttons stay adjacent). Lifecycle runs after placement.
	 * Off-page features stay disabled until navigation re-evaluates them.
	 *
	 * The work list itself lives in featureNavigationPipeline beside the SPA-navigation entry,
	 * so cold load is not a sibling door into enablement; this method only supplies the
	 * orchestrator-owned dependencies.
	 */
	async enableRegisteredForCurrentPage(): Promise<void> {
		await runColdLoadEnablement({
			areDependenciesMet: (feature) => featureNavigationManager.areDependenciesMet(feature),
			ensureControlsRebindWatcher: () => this.ensureControlsRebindWatcher(),
			getFeatures: () => this.getFeaturesSortedByPriority(),
			hasButtons: (feature, id) => this.registry.hasButtons(feature, id),
			initFeature: (feature, config) => this.lifecycle.initFeature(feature, config),
			isFeatureEnabled: (id) => this.featureEnabledState.get(id) === true,
			updateFeatureEnabledState: (id, enabled, config, options) =>
				this.updateFeatureEnabledState(id, enabled, config, options)
		});
	}

	getFeaturesSortedByPriority(): AnyFeatureBase[] {
		if (!this.sortedFeaturesCache || this.sortedFeaturesCacheDirty) {
			this.sortedFeaturesCache = this.registry.getAll().sort((a, b) => {
				const priorityA = metadataRegistry.get(a.id)?.priority ?? 0;
				const priorityB = metadataRegistry.get(b.id)?.priority ?? 0;
				if (priorityA !== priorityB) return priorityA - priorityB;
				/**
				 * `priority` is unset on nearly every feature, and `Array.sort` is stable, so ties
				 * would keep `registry.getAll()`'s insertion order. That order is the order concurrent
				 * chunk imports happened to finish registering, which differs on every page load -
				 * the same race that used to shuffle the player-control row. Break ties on the id so
				 * every pass that walks features sees one fixed sequence.
				 */
				return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
			});
			this.sortedFeaturesCacheDirty = false;
		}
		return this.sortedFeaturesCache;
	}

	invalidateButtonCache() {
		buttonPlacement.invalidateCache();
	}

	isFeatureEnabled(id: FeatureKeys): boolean {
		return this.featureEnabledState.get(id) ?? false;
	}

	async notifyConfigChange<K extends FeatureKeys>(id: K, config: configuration[K]) {
		const feature = this.registry.getFeature(id);
		if (!feature) return;
		const prevConfig = getConfig(id);
		// The store write stays synchronous at entry: configProvider is the sole writer and its
		// broadcast must not be deferred behind a queue waiting on an in-flight update. Only the
		// lifecycle + placement half below serializes against the per-feature lock.
		applyFeatureConfig(id, config);
		if (deepEqual(prevConfig, config)) return;
		await this.enterConfigChange(id, config, feature);
	}

	async reconcileFeature<K extends FeatureKeys>(id: K, config: configuration[K], enabled: boolean) {
		if (!this.registry.getFeature(id)) {
			/**
			 * A lazy chunk may still be importing. Keep the fresh config so the late-enable at
			 * registration applies this change instead of a stale pre-write snapshot; the
			 * feature enables as soon as its chunk lands.
			 */
			applyFeatureConfig(id, config);
			return;
		}
		await this.notifyConfigChange(id, config);
		await this.updateFeatureEnabledState(id, enabled, config);
	}

	/** Schedule the deferred 3s placement recheck for a feature (explicit callers). */
	requestPlacementRecheck<K extends FeatureKeys>(id: K, config: configuration[K]): void {
		const feature = this.registry.getFeature(id);
		if (!feature) return;
		this.schedulePlacementRecheck(feature, id, config);
	}

	setFeatureEnabled(id: FeatureKeys, enabled: boolean): void {
		this.sortedFeaturesCacheDirty = true;
		this.featureEnabledState.set(id, enabled);
	}

	async updateFeatureEnabledState<K extends FeatureKeys>(
		id: K,
		enabled: boolean,
		config: configuration[K],
		options?: UpdateFeatureEnabledStateOptions
	) {
		const feature = this.registry.getFeature(id);
		if (!feature) return;
		if (this.updatingFeatures.has(id)) {
			this.queuePendingOps(id, { update: [{ config, enabled, options }] });
			return;
		}
		this.updatingFeatures.add(id);
		try {
			const state = this.resolveFeatureState(id, feature, enabled, config);
			if (!state.hasChanged) {
				// The config is unchanged, but the DOM may not be: the player controls re-render
				// on live streams and can destroy an already-placed button. Placement verification
				// still runs so the button is re-added instead of staying lost until the next
				// config change.
				if (state.canEnable && !options?.skipButtons) {
					await this.applyButtonPlacement(feature, id, config, state.canEnable);
				} else if (!state.canEnable) {
					this.cancelPlacementRecheck(id);
				}
				return;
			}
			this.featureEnabledState.set(id, state.canEnable);
			if (!state.canEnable) {
				this.cancelPlacementRecheck(id);
			}
			if (!options?.skipButtons) {
				await this.applyButtonPlacement(feature, id, config, state.canEnable);
			}
			if (options?.skipLifecycle) {
				this.phaseOneTransitions.set(id, {
					canEnable: state.canEnable,
					config,
					feature,
					lifecyclePending: true,
					prevEnabled: state.prevEnabled
				});
				return;
			}
			await this.executeLifecycleTransition(
				feature,
				id,
				config,
				state.canEnable,
				state.prevEnabled
			);
			// Recheck is outcome-driven in applyButtonPlacement; do not schedule unconditionally here.
		} finally {
			this.updatingFeatures.delete(id);
			await this.replayPendingOps(id);
		}
	}

	async updateFeatureOnNavigation<K extends FeatureKeys>(id: K, navigationType: string) {
		const feature = this.registry.getFeature(id);
		if (!feature) return;
		const config = getConfigOr(id, feature.defaults as configuration[K]);
		const isEnabled =
			this.safelyExecuteSync<boolean>(id, "navigate", () => resolveEnabled(config), {
				subPhase: "dependencies"
			}) ?? false;
		await this.updateFeatureEnabledState(id, isEnabled, config);
		const isActive = this.featureEnabledState.get(id);
		if (isActive) {
			await this.safelyExecute(
				id,
				"navigate",
				async () => this.lifecycle.navigateFeature(feature, config, navigationType),
				{
					subPhase: "lifecycle"
				}
			);
			await this.applyButtonPlacement(feature, id, config, true);
		}
	}

	/** Public placement entry for the navigation pipeline (one pass per feature). */
	async verifyButtonPlacement<K extends FeatureKeys>(
		id: K,
		config: configuration[K],
		canEnable: boolean
	): Promise<PlacementOutcome[]> {
		const feature = this.registry.getFeature(id);
		if (!feature) return [];
		return this.applyButtonPlacement(feature, id, config, canEnable);
	}

	protected override getFeatureIdForErrorLogging(): FeatureKeys | FeatureKeysWithState {
		return "featureOrchestrator" as FeatureKeys;
	}

	private applyButtonPlacement<K extends FeatureKeys>(
		feature: AnyFeatureBase,
		id: K,
		config: configuration[K],
		canEnable: boolean
	): Promise<PlacementOutcome[]> {
		if (!this.registry.hasButtons(feature, id)) {
			this.cancelPlacementRecheck(id);
			return Promise.resolve([]);
		}
		return this.safelyExecute<PlacementOutcome[]>(
			id,
			"enable",
			async () => {
				if (!feature.buttons?.length) return [];
				return buttonPlacement.placeFeatureButtons({
					buttons: feature.buttons,
					canEnable,
					config,
					featureId: id
				});
			},
			{
				fallback: [],
				subPhase: "buttons"
			}
		)
			.then((outcomes) => outcomes ?? [])
			.then((outcomes) => {
				// Outcome-driven recheck: only deferred buttons get a 3s pass, and only
				// MAX_PLACEMENT_RECHECKS times in a row; cancelPlacementRecheck resets the
				// count on every terminal outcome. Semantics live on buttonPlacement;
				// this module only schedules.
				if (
					!canEnable ||
					!placementNeedsRecheck(outcomes) ||
					(this.placementRecheckAttempts.get(id) ?? 0) >= MAX_PLACEMENT_RECHECKS
				) {
					this.cancelPlacementRecheck(id);
				} else {
					this.schedulePlacementRecheck(feature, id, config);
				}
				return outcomes;
			});
	}

	private cancelPlacementRecheck(id: FeatureKeys): void {
		const timer = this.placementRechecks.get(id);
		if (timer !== undefined) {
			clearTimeout(timer);
			this.placementRechecks.delete(id);
		}
		this.placementRecheckAttempts.delete(id);
	}

	/**
	 * The player controls re-render on live streams and whenever YouTube rebuilds the player
	 * chrome, destroying already-placed feature buttons. Config changes and the one-shot
	 * post-enable recheck cannot see a re-render that happens later - by then nothing runs a
	 * placement pass again and the button stays gone for the rest of the page session. Watch
	 * the controls (re)appearances instead; the per-button DOM check in buttonPlacement turns
	 * each pass into a re-add only for the buttons that are actually missing.
	 */
	private ensureControlsRebindWatcher() {
		if (this.controlsRebindUnsubscribe) return;
		this.controlsRebindUnsubscribe = subscribeToDomMutations(
			`${readinessSelectors.playerControlsLeft}, ${readinessSelectors.playerControlsRight}`,
			() => {
				// Placement itself appends buttons inside the controls, so debounce to keep those
				// additions - and bursts of re-render mutations - from re-triggering the pass.
				if (this.controlsRebindTimer) clearTimeout(this.controlsRebindTimer);
				this.controlsRebindTimer = setTimeout(() => {
					this.controlsRebindTimer = null;
					void this.rebindButtonsAfterControlsRender();
				}, 300);
			},
			// YouTube re-renders the player chrome as a whole; the controls are descendants
			// of the inserted subtree, not the added nodes themselves.
			{ deep: true }
		);
	}

	/**
	 * Acquire/queue/release for the config-change work, the same discipline as
	 * updateFeatureEnabledState: a settings write landing while an update of this feature is in
	 * flight queues instead of interleating its lifecycle and placement passes with it. Replays
	 * land here too, never in notifyConfigChange: its deepEqual guard would short-circuit
	 * against the config that write already put in the store.
	 */
	private async enterConfigChange<K extends FeatureKeys>(
		id: K,
		config: configuration[K],
		feature: AnyFeatureBase
	) {
		if (this.updatingFeatures.has(id)) {
			this.queuePendingOps(id, { configChange: { config, feature } });
			return;
		}
		this.updatingFeatures.add(id);
		try {
			await this.runConfigChangeWork(id, config, feature);
		} finally {
			this.updatingFeatures.delete(id);
			await this.replayPendingOps(id);
		}
	}

	private async executeLifecycleTransition<K extends FeatureKeys>(
		feature: AnyFeatureBase,
		id: K,
		config: configuration[K],
		canEnable: boolean,
		prevEnabled: boolean
	) {
		const pending = this.phaseOneTransitions.get(id);
		if (pending) pending.lifecyclePending = false;
		if (canEnable && !prevEnabled) {
			await this.safelyExecute(
				id,
				"enable",
				async () => this.lifecycle.enableFeature(feature, config),
				{ subPhase: "lifecycle" }
			);
		}
		if (!canEnable && prevEnabled) {
			await this.safelyExecute(
				id,
				"disable",
				async () => this.lifecycle.disableFeature(feature, config),
				{
					subPhase: "lifecycle"
				}
			);
		}
	}

	/**
	 * Merge one op kind into the pending record, keeping the other kind's slot: reconcileFeature
	 * queues a config change and then an update for the same feature while an update is in
	 * flight, and a single op slot would let the second queueing drop the first. Within the
	 * update slot the merge is direction-aware: a request for the same `enabled` replaces the
	 * newest entry (preserving last-write-wins for config-only re-requests), while a flip
	 * appends. Dropping the flip's first leg is the playlistLength failure mode - the replay
	 * then resolved "no change" and ran neither lifecycle leg.
	 */
	private queuePendingOps<K extends FeatureKeys>(id: K, entry: PendingOps): void {
		const pending = this.pendingUpdates.get(id);
		if (!pending) {
			this.pendingUpdates.set(id, entry);
			return;
		}
		if (entry.configChange) pending.configChange = entry.configChange;
		for (const update of entry.update ?? []) {
			const updates = pending.update ?? [];
			const last = updates.at(-1);
			if (last && last.enabled === update.enabled) {
				updates[updates.length - 1] = update;
			} else {
				updates.push(update);
			}
			pending.update = updates;
		}
	}

	private async rebindButtonsAfterControlsRender() {
		for (const feature of this.registry.getAll()) {
			if (this.featureEnabledState.get(feature.id) !== true) continue;
			if (!this.registry.hasButtons(feature, feature.id)) continue;
			const config = getConfigOr(feature.id, feature.defaults);
			await this.applyButtonPlacement(feature, feature.id, config, true);
		}
	}

	/**
	 * Drain the ops queued for `id` while it was in flight. DEADLOCK RULE: this runs only from a
	 * `finally`, after `updatingFeatures.delete(id)` - replays re-enter the same entries
	 * (enterConfigChange / updateFeatureEnabledState), which queue-check before acquiring, so a
	 * replay never re-acquires the lock while holding it; the lock is a plain flag, not
	 * reentrant, and a queued op runs here, after release, never inline with the flag still set.
	 *
	 * The config-change slot is taken first and the update array left in the map: the entry the
	 * config-change replay calls drains that array in its own finally, so requests queued during
	 * that run merge into it (queuePendingOps' direction rule) and replay in order instead of
	 * racing behind an older captured one. The update loop keeps that same shape - one entry is
	 * shifted and replayed while the rest stay in the map, so requests queued during that replay
	 * append behind them, and each shifted entry is consumed by exactly one replay because the
	 * shift lands before the await.
	 */
	private async replayPendingOps<K extends FeatureKeys>(id: K): Promise<void> {
		const pending = this.pendingUpdates.get(id);
		if (!pending) return;
		const { configChange } = pending;
		if (configChange) {
			delete pending.configChange;
			if (!pending.update?.length) this.pendingUpdates.delete(id);
			await this.enterConfigChange(
				id,
				configChange.config as configuration[K],
				configChange.feature
			);
			return;
		}
		const { update: updates } = pending;
		while (updates?.length) {
			const update = updates.shift();
			if (!update) break;
			if (!updates.length) this.pendingUpdates.delete(id);
			await this.updateFeatureEnabledState(
				id,
				update.enabled,
				update.config as configuration[K],
				update.options
			);
		}
	}

	private resolveFeatureState<K extends FeatureKeys>(
		id: K,
		feature: AnyFeatureBase,
		enabled: boolean,
		config: configuration[K]
	) {
		const prevEnabled = this.featureEnabledState.get(id) ?? false;
		const prevConfig = getConfig(id);
		const depsMet =
			this.safelyExecuteSync<boolean>(
				id,
				"enable",
				() => featureNavigationManager.areDependenciesMet(feature),
				{
					subPhase: "dependencies"
				}
			) ?? false;
		const canEnable = enabled && depsMet;
		const hasEnabledChanged = prevEnabled !== canEnable;
		const hasConfigChanged =
			this.safelyExecuteSync<boolean>(id, "config", () => !deepEqual(prevConfig, config), {
				subPhase: "dependencies"
			}) ?? false;
		return { canEnable, hasChanged: hasEnabledChanged || hasConfigChanged, prevEnabled };
	}

	/**
	 * The lifecycle + placement half of a config change, run under the per-feature lock (first
	 * run and replay share this path, so a replayed op's parameters are its own). Dependencies
	 * resolve here, at run time: a replayed op runs after the update it queued behind, and that
	 * update may have moved the page the gate checks.
	 */
	private async runConfigChangeWork<K extends FeatureKeys>(
		id: K,
		config: configuration[K],
		feature: AnyFeatureBase
	) {
		const depsMet =
			this.safelyExecuteSync<boolean>(
				id,
				"config:dependencies",
				() => featureNavigationManager.areDependenciesMet(feature),
				{
					fallback: false
				}
			) ?? false;
		// The page gate covers this lifecycle call like every other path: a config write on a
		// page the feature does not target must not run onConfigChange there (the config-toggle
		// factory applies state from it). State stays correct either way - the navigation pass
		// tears an off-page feature down, and updateFeatureEnabledState resolves against this
		// same deps check.
		if (depsMet) {
			await this.safelyExecute<void>(id, "config:lifecycle", async () => {
				await this.lifecycle.configChange(feature, config);
			});
		}
		const resolved =
			this.safelyExecuteSync<boolean>(id, "config:dependencies", () => resolveEnabled(config), {
				fallback: false
			}) ?? false;
		const canEnable = resolved && depsMet;
		await this.applyButtonPlacement(feature, id, config, canEnable);
	}

	/**
	 * Placement can lose to the player controls re-rendering right after the button is placed, and a deferred
	 * placement can fire against a target that then vanishes again. One shared timer per feature; only
	 * scheduled when placement outcomes include a deferred button.
	 */
	private schedulePlacementRecheck<K extends FeatureKeys>(
		feature: AnyFeatureBase,
		id: K,
		_config: configuration[K]
	) {
		// Count before cancelling: cancel resets the attempts map, and the incremented
		// count is restored right after so the chain cap in applyButtonPlacement sees it.
		const attempts = (this.placementRecheckAttempts.get(id) ?? 0) + 1;
		this.cancelPlacementRecheck(id);
		this.placementRecheckAttempts.set(id, attempts);
		const timer = setTimeout(() => {
			this.placementRechecks.delete(id);
			if (this.featureEnabledState.get(id) !== true) return;
			if (!this.registry.getFeature(id)) return;
			// Re-read the config instead of using the one captured when this recheck was scheduled: a
			// config change in the meantime (a button placement move, for one) would otherwise be undone
			// by the stale pass seconds later, and nothing would move the button back.
			const config = getConfigOr(id, feature.defaults as configuration[K]);
			void this.applyButtonPlacement(feature, id, config, true);
		}, 3000);
		this.placementRechecks.set(id, timer);
	}
}
