import type {
	FeatureButton,
	FeatureKeys,
	FeatureKeysWithState,
	ShouldRenderGateKind
} from "@/src/features/_registry/types";
import type { ButtonConfigSlice } from "@/src/features/buttonController/resolveButtonConfig";
import type {
	AllButtonNames,
	ButtonPlacement,
	configuration,
	FullscreenPlacement,
	Nullable
} from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { FeatureManagerBase } from "@/src/features/_registry/featureManagerBase";
import { metadataRegistry } from "@/src/features/_registry/featureMetadataRegistry";
import {
	cancelDeferredPlacements,
	checkIfFeatureButtonExists,
	getFeatureButton,
	removeButton
} from "@/src/features/buttonController/ButtonController";
import {
	clearContainerNodes,
	getTrackedButtonEnabled,
	getTrackedButtonFullscreenPlacement,
	getTrackedButtonInitialized,
	getTrackedButtonPlacement,
	isTrackedButtonLanded,
	setTrackedButtonEnabled,
	setTrackedButtonInitialized,
	setTrackedButtonPlacement,
	trackedButtons,
	updateTrackedButtonConfig,
	updateTrackedButtonLabelResolver
} from "@/src/features/buttonController/buttonPlacementState";
import { resumeContainerTracking } from "@/src/features/buttonController/containerTracking";
import { enableFeatureMenuButton } from "@/src/features/buttonController/featureMenu";
import { resolveButtonConfig } from "@/src/features/buttonController/resolveButtonConfig";

export type PlacementOutcome = {
	detail: "deferred" | "inactive" | "landed" | "removed" | "unchanged";
	landed: boolean;
	name: AllButtonNames;
};

export type PlacementStateSnapshot = {
	domPresent: AllButtonNames[];
	tracked: {
		enabled: boolean;
		initialized: boolean;
		name: AllButtonNames;
		placement: ButtonPlacement | undefined;
	}[];
};

/** One feature's buttons to place in a priority-ordered batch. */
export type PriorityPlacementItem<K extends FeatureKeys = FeatureKeys> = {
	buttons: FeatureButton<K>[];
	canEnable: boolean;
	config: configuration[K];
	featureId: K;
	/** Lower numbers place first in shared containers (metadata.priority). */
	priority?: number;
};

/**
 * Owns feature-button placement: readiness (menu button + targets), per-button add/remove,
 * tracked state, and the sequential same-feature order that keeps sibling buttons adjacent.
 *
 * Feature modules still supply `btn.add` / `btn.remove` closures (icons, listeners, live guards).
 * This module decides when to call them and records whether the button landed in the DOM.
 */
class ButtonPlacementManager extends FeatureManagerBase {
	private readinessPromise: Nullable<Promise<void>> = null;
	private updatingButtonStates = new Map<string, Promise<void>>();

	describeState(): PlacementStateSnapshot {
		const tracked = Array.from(trackedButtons.entries()).map(([name, info]) => ({
			enabled: info.enabled,
			initialized: info.initialized,
			name,
			placement: info.currentPlacement
		}));
		const domPresent = tracked
			.filter((entry) => !!getFeatureButton(entry.name))
			.map((entry) => entry.name);
		return { domPresent, tracked };
	}

	invalidateCache() {
		// One invalidation path for navigation: container nodes + next-place readiness.
		clearContainerNodes();
		this.readinessPromise = null;
		// Deferrals armed against the page being left must not fire into the next one; placement
		// is re-run from scratch there and arms its own.
		cancelDeferredPlacements();
		// Navigation also stopped the placement observers (yt-navigate-start → deactivate), and
		// the placement pass only re-arms them when a below_player button actually re-adds. A
		// container that survived the re-render resolves as "unchanged" and would keep dead
		// observers for the rest of the page session: mini player exit never re-syncs geometry,
		// theater toggles never re-home the container (#1535).
		resumeContainerTracking();
	}

	/**
	 * Places every button of one feature, sequentially. Same-feature buttons stay adjacent
	 * because the next `add` does not start until the previous one has finished.
	 *
	 * Returns outcomes so callers can skip recheck work when every button is already landed.
	 */
	async placeFeatureButtons<K extends FeatureKeys>(input: {
		buttons: FeatureButton<K>[];
		canEnable: boolean;
		config: configuration[K];
		featureId: K;
	}): Promise<PlacementOutcome[]> {
		const { buttons, canEnable, config, featureId } = input;
		if (!buttons.length) return [];
		if (canEnable && (await this.allButtonsUnchanged(featureId, buttons, config))) {
			return buttons.map((btn) => ({ detail: "unchanged", landed: true, name: btn.name }));
		}
		await this.ensureReadiness();
		const outcomes: PlacementOutcome[] = [];
		for (const btn of buttons) {
			outcomes.push(await this.placeOneButton(featureId, btn, config, canEnable));
		}
		return outcomes;
	}

	/**
	 * Places buttons for several features in one pass: sort by priority, ensure readiness once,
	 * then place feature by feature. Within a feature, buttons stay sequential so siblings
	 * remain adjacent. Use this for cold-load / page-relevant enable instead of calling
	 * placeFeatureButtons once per feature.
	 */
	async placeFeaturesByPriority(
		items: PriorityPlacementItem[]
	): Promise<Map<FeatureKeys, PlacementOutcome[]>> {
		const results = new Map<FeatureKeys, PlacementOutcome[]>();
		if (!items.length) return results;
		const ordered = [...items].sort((a, b) => {
			const byPriority = (a.priority ?? 0) - (b.priority ?? 0);
			/**
			 * Same id tiebreak as `getFeaturesSortedByPriority`: priority is unset on nearly every
			 * feature, so a stable sort would otherwise inherit the registration-order race that made
			 * the control row reshuffle between tabs.
			 */
			if (byPriority !== 0) return byPriority;
			return a.featureId < b.featureId ? -1 : a.featureId > b.featureId ? 1 : 0;
		});
		// `.some` cannot await, and the predicate is async now: keep its short-circuit so the
		// readiness promise is only touched when at least one feature actually has work. The scan
		// records each verdict so the placement loop reuses it instead of asking again: the
		// predicate is pure and its `shouldRender` probe can be a bounded DOM wait, so one
		// evaluation per feature per pass instead of one per loop.
		const unchanged = new Map<FeatureKeys, boolean>();
		let needsWork = false;
		for (const item of ordered) {
			if (!item.canEnable) continue;
			const verdict = await this.allButtonsUnchanged(item.featureId, item.buttons, item.config);
			unchanged.set(item.featureId, verdict);
			if (!verdict) {
				needsWork = true;
				break;
			}
		}
		if (needsWork) {
			await this.ensureReadiness();
		}
		for (const item of ordered) {
			const { buttons, canEnable, config, featureId } = item;
			if (!buttons.length) {
				results.set(featureId, []);
				continue;
			}
			// The scan left no verdict only for features it skipped (disabled) or never reached
			// after its break; those decide here and the map keeps the one-evaluation-per-pass
			// rule. The `canEnable` guard mirrors the scan's skip so a disabled feature never pays
			// the probe (it goes straight to placement below).
			let isUnchanged = unchanged.get(featureId);
			if (isUnchanged === undefined) {
				isUnchanged = canEnable && (await this.allButtonsUnchanged(featureId, buttons, config));
				unchanged.set(featureId, isUnchanged);
			}
			if (canEnable && isUnchanged) {
				results.set(
					featureId,
					buttons.map((btn) => ({ detail: "unchanged", landed: true, name: btn.name }))
				);
				continue;
			}
			const outcomes: PlacementOutcome[] = [];
			for (const btn of buttons) {
				outcomes.push(await this.placeOneButton(featureId, btn, config, canEnable));
			}
			results.set(featureId, outcomes);
		}
		return results;
	}

	protected override getFeatureIdForErrorLogging(): FeatureKeys | FeatureKeysWithState {
		return "buttonPlacement" as FeatureKeys;
	}

	/**
	 * True when every button already sits exactly where a pass would leave it: tracked state,
	 * resolved button config and live DOM presence all match. That is the short-circuit - the
	 * pass can report `unchanged` without touching readiness, `add` or `remove`.
	 *
	 * `shouldRender` is part of "exactly where a pass would leave it" and is the one input no
	 * tracked state remembers: a settings toggle that gates the button (volumeBoost.mode, ...)
	 * flips it while everything else stays identical, and without asking it here the predicate
	 * would strand a button whose condition went false. Evaluated last, and only for a button
	 * that passed every cheaper check, so a button that needs work never pays for it - it can
	 * be a bounded DOM wait (openTranscriptButton).
	 *
	 * Pure predicate: reads only (including the `shouldRender` gates it asks), never mutates, so
	 * a placement pass may evaluate it once per feature and reuse the verdict.
	 */
	private async allButtonsUnchanged<K extends FeatureKeys>(
		featureId: K,
		buttons: FeatureButton<K>[],
		config: configuration[K]
	): Promise<boolean> {
		for (const btn of buttons) {
			const nextBtnCfg = resolveButtonConfig(config, featureId, btn.name);
			if (nextBtnCfg?.enabled === false) return false;
			const nextPlacement = nextBtnCfg?.placement;
			const nextFullscreenPlacement = nextBtnCfg?.fullscreenPlacement ?? "same";
			if (!isTrackedButtonLanded(btn.name)) return false;
			if (getTrackedButtonPlacement(btn.name) !== nextPlacement) return false;
			if ((getTrackedButtonFullscreenPlacement(btn.name) ?? "same") !== nextFullscreenPlacement)
				return false;
			const expectedPlacement = nextPlacement ?? "feature_menu";
			if (!checkIfFeatureButtonExists(btn.name, expectedPlacement)) return false;
			if (!getFeatureButton(btn.name)) return false;
			if (typeof btn.shouldRender === "function" && !(await btn.shouldRender(config))) {
				return false;
			}
		}
		return true;
	}

	private computeButtonActive<K extends FeatureKeys>(
		btn: FeatureButton<K>,
		config: configuration[K],
		canEnable: boolean,
		nextBtnCfg: Nullable<ButtonConfigSlice>
	): Promise<boolean> {
		return (async () => {
			const passesCondition =
				typeof btn.shouldRender === "function" ? await btn.shouldRender(config) : true;
			return canEnable && (nextBtnCfg?.enabled ?? true) && passesCondition;
		})();
	}

	/**
	 * Menu readiness once per feature, not once per button. Concurrent callers share one promise.
	 */
	private ensureReadiness(): Promise<void> {
		if (!this.readinessPromise) {
			this.readinessPromise = enableFeatureMenuButton().finally(() => {
				this.readinessPromise = null;
			});
		}
		return this.readinessPromise;
	}

	/**
	 * How this feature's `shouldRender` gate resolves, declared in its feature metadata
	 * (`shouldRenderGateKind`): `config` when only a config write can flip the gate
	 * (volumeBoost.mode), `environment` when page/DOM state can flip it at any time, `page`
	 * when page/DOM state decides it but the gate checks definitively within one pass
	 * (openTranscriptButton's bounded wait for the transcript section).
	 *
	 * Defaults to `environment` - the safe direction for an undeclared gate: a wrong environment
	 * kind costs a bounded 3s retry, while a wrong config or page kind silently strands a button
	 * that could have appeared (the transcript section renders after the placement pass).
	 */
	private gateKindFor<K extends FeatureKeys>(featureId: K): ShouldRenderGateKind {
		return metadataRegistry.get(featureId)?.shouldRenderGateKind ?? "environment";
	}

	private async placeOneButton<K extends FeatureKeys>(
		featureId: K,
		btn: FeatureButton<K>,
		config: configuration[K],
		canEnable: boolean
	): Promise<PlacementOutcome> {
		const nextBtnCfg = resolveButtonConfig(config, featureId, btn.name);
		const isActive = await this.computeButtonActive(btn, config, canEnable, nextBtnCfg);
		const nextPlacement = nextBtnCfg?.placement;
		const nextFullscreenPlacement = nextBtnCfg?.fullscreenPlacement ?? "same";
		const wasActiveBefore = isTrackedButtonLanded(btn.name);

		await this.updateButtonPlacement(
			featureId,
			btn,
			config,
			isActive,
			nextPlacement,
			nextFullscreenPlacement
		);

		if (!isActive) {
			// The feature and its config still want this button; only the shouldRender condition
			// said no. What happens next depends on how that gate resolves (feature metadata,
			// `shouldRenderGateKind`):
			// - environment gate (page/DOM-driven): the condition can become true later with no
			//   config change - the transcript section renders after the pass, and it can leave
			//   again after the button landed. Defer in BOTH the landed and the never-landed case
			//   so the 3s recheck keeps the repair path: a landed button losing its condition to
			//   the DOM is a flip a timer can undo, while a terminal outcome would strand it
			//   until the next config change or navigation.
			// - config gate (settings-driven): only a config write can flip it, and every config
			//   write re-runs placement itself, so no timer can ever change the answer. Was-landed
			//   is terminal "removed" (the settings toggle flipped the gate off); never-landed is
			//   terminal "inactive" (volumeBoost's shipped default: mode global, button never
			//   wanted). Deferring either would re-derive the same answer every 3s forever.
			// - page gate (DOM-driven but definitive per pass): the gate's own bounded wait
			//   already settled this pass (openTranscriptButton: no transcript section after the
			//   wait means this page has no transcript), so it is terminal like a config gate -
			//   "inactive" never-landed, "removed" was-landed - and the next placement pass
			//   re-evaluates it. Deferring would re-derive the same answer every 3s forever.
			// A disabled feature or button config stays terminal "removed".
			const wanted = canEnable && (nextBtnCfg?.enabled ?? true);
			if (wanted && this.gateKindFor(featureId) === "environment") {
				return { detail: "deferred", landed: false, name: btn.name };
			}
			if (wanted && !wasActiveBefore) return { detail: "inactive", landed: false, name: btn.name };
			return { detail: "removed", landed: false, name: btn.name };
		}
		const landed = !!getFeatureButton(btn.name);
		if (!landed) return { detail: "deferred", landed: false, name: btn.name };
		if (wasActiveBefore && !nextPlacement)
			return { detail: "unchanged", landed: true, name: btn.name };
		return { detail: "landed", landed: true, name: btn.name };
	}

	private async updateButtonPlacement<K extends FeatureKeys>(
		featureId: K,
		btn: FeatureButton<K>,
		config: configuration[K],
		isActive: boolean,
		nextPlacement?: ButtonPlacement,
		nextFullscreenPlacement: FullscreenPlacement = "same"
	) {
		const lockKey = `${featureId}:${btn.name}`;

		const pending = this.updatingButtonStates.get(lockKey);
		if (pending) await pending;

		const updatePromise = (async () => {
			try {
				const wasActive =
					getTrackedButtonInitialized(btn.name) && getTrackedButtonEnabled(btn.name);
				const prevPlacement = getTrackedButtonPlacement(btn.name);
				const moved = prevPlacement !== nextPlacement;
				const prevFullscreenPlacement = getTrackedButtonFullscreenPlacement(btn.name) ?? "same";
				const fullscreenChanged = prevFullscreenPlacement !== nextFullscreenPlacement;
				// A player-controls re-render can destroy a placed button while the tracked state
				// still says it is active. Presence at the expected placement - not the tracked flag
				// alone - decides whether an add is needed, so a placement pass that runs after the
				// re-render actually re-adds the button instead of skipping it as "already placed".
				const expectedPlacement = nextPlacement ?? prevPlacement ?? "feature_menu";
				const domPresent = checkIfFeatureButtonExists(btn.name, expectedPlacement);

				if (wasActive && (!isActive || moved)) {
					await this.safelyExecute(
						featureId,
						"buttons:remove",
						async () => {
							if (btn.remove) {
								await btn.remove(prevPlacement);
							} else {
								removeButton(btn.name, prevPlacement);
								eventManager.removeEventListeners(featureId);
								await btn.onRemove?.(prevPlacement);
							}
						},
						{ shouldRethrow: true }
					);
				}

				// The add path also covers a re-render that destroyed the button while tracked
				// state still said active: !domPresent re-adds it instead of skipping.
				if (isActive && (!wasActive || moved || fullscreenChanged || !domPresent)) {
					await this.safelyExecute(
						featureId,
						"buttons:add",
						async () => {
							if (fullscreenChanged && !moved && wasActive) {
								updateTrackedButtonConfig(btn.name, nextFullscreenPlacement);
							}
							if (!wasActive) {
								await btn.add(config);
							} else {
								const buttonExists = checkIfFeatureButtonExists(
									btn.name,
									nextPlacement ?? "feature_menu"
								);
								if (!buttonExists) {
									await btn.add(config);
								}
							}
							if (btn.labelResolver) {
								updateTrackedButtonLabelResolver(btn.name, btn.labelResolver);
							}
						},
						{ shouldRethrow: true }
					);
				}

				// Only mark the button active when it actually landed in the DOM.
				const landed = isActive && !!getFeatureButton(btn.name);
				setTrackedButtonEnabled(btn.name, landed);
				setTrackedButtonInitialized(btn.name, true);
				if (nextPlacement) setTrackedButtonPlacement(btn.name, nextPlacement);
			} finally {
				this.updatingButtonStates.delete(lockKey);
			}
		})();

		this.updatingButtonStates.set(lockKey, updatePromise);
		await updatePromise;
	}
}

/**
 * True when outcomes include deferred buttons. Callers schedule a deferred
 * recheck; they must not re-encode what each detail value means. Inactive,
 * landed, removed and unchanged are terminal outcomes.
 */
export function placementNeedsRecheck(outcomes: PlacementOutcome[]): boolean {
	if (!outcomes.length) return false;
	return outcomes.some((outcome) => outcome.detail === "deferred");
}

export const buttonPlacement = new ButtonPlacementManager();
