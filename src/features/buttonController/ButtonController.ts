import type { AllButtonNames, ButtonPlacement, FullscreenPlacement } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { featureConfigManager } from "@/src/features/_registry/featureConfigManager";
import { metadataRegistry } from "@/src/features/_registry/featureMetadataRegistry";
import { resolveEnabled } from "@/src/features/_registry/featureRegistryCore";
import { getFeatureIcon, type GetIconType, isToggleIcon, type ToggleIcon } from "@/src/icons";
import { getButtonColor } from "@/src/utils/deep-dark-theme";
import { createStyledElement } from "@/src/utils/dom/elements";
import {
	subscribeToDomMutations,
	type UnsubscribeFromDomMutations
} from "@/src/utils/dom/observers/domMutationBus";
import { createTooltip, removeTooltip } from "@/src/utils/dom/tooltip";

import type { ListenerType } from "./types";

import { markButtonOrderTarget } from "./buttonOrder";
import {
	buttonContainerId,
	getCachedContainer,
	trackButton as trackButtonState,
	trackedButtons,
	untrackButton as untrackButtonState,
	updateTrackedButtonChecked,
	updateTrackedButtonLabel
} from "./buttonPlacementState";
import {
	getEffectivePlacement,
	getPlacementRoot,
	getPlacementSelector,
	invalidateContainerCache,
	placeButton,
	startPlacementTracking,
	stopPlacementTracking
} from "./containerTracking";
import {
	addFeatureItemToMenu,
	getFeatureButtonId,
	getFeatureIds,
	getFeatureMenuItem,
	removeFeatureItemFromMenu
} from "./featureMenu";
import { isFullscreen } from "./placementTransition";
import { resolveButtonConfig } from "./resolveButtonConfig";
import "./index.css";

// ─── Re-exports from sub-modules ──────────────────────────────────

export { buttonContainerId };
export {
	addFeatureItemToMenu,
	getFeatureIds,
	getFeatureMenuItem,
	getFeatureMenuItemIcon,
	getFeatureMenuItemLabel,
	hasFeaturesInMenu,
	removeFeatureItemFromMenu
} from "./featureMenu";
export {
	bindFeatureMenuEventListeners,
	enableFeatureMenu,
	enableFeatureMenuButton,
	getFeatureButtonId,
	setupFeatureMenuEventListeners,
	updateFeatureMenuTitle
} from "./featureMenu";
export type { ListenerType } from "./types";

// ─── Deferred placement ──────────────────────────────────────────

/**
 * Armed "place this button as soon as its placement target renders" subscriptions, keyed by button
 * name. Every deferral keeps its handle here so the lifecycle that armed it can cancel it before it
 * fires: `removeButton` (per button), `cancelDeferredPlacements()` on navigation, and a superseding
 * arm for the same name all go through this map instead of leaving a discarded unsubscribe.
 */
const pendingPlacement = new Map<AllButtonNames, UnsubscribeFromDomMutations>();

// ─── Exported functions ───────────────────────────────────────────

/**
 * What `addButton` accepts. `buttonName`, `placement`, `listener` and `fullscreenPlacement` are
 * required: the first three identify and wire the button, and `fullscreenPlacement` has no
 * name-derived default - it comes from the resolved button config the caller was handed by the
 * orchestrator, so re-deriving it here would read a different source than the placement pass.
 *
 * The rest default from the button name: `icon` from `getFeatureIcon`, `label` from the
 * `pages.content.features.<buttonName>.button.label` i18n convention, `isToggle` and
 * `initialChecked` to `false`, and `labelResolver` to re-deriving that default label so a locale
 * change still refreshes it.
 */
export type AddButtonOptions<
	Name extends AllButtonNames,
	Placement extends ButtonPlacement,
	Toggle extends boolean
> = {
	buttonName: Name;
	fullscreenPlacement: FullscreenPlacement;
	icon?: GetIconType<Name, Placement>;
	initialChecked?: boolean;
	isToggle?: boolean;
	label?: string;
	labelResolver?: () => string;
	listener: ListenerType<Toggle>;
	placement: Placement;
};

export async function addButton<
	Name extends AllButtonNames,
	Placement extends ButtonPlacement,
	Toggle extends boolean
>(options: AddButtonOptions<Name, Placement, Toggle>) {
	const {
		buttonName,
		fullscreenPlacement,
		icon,
		initialChecked = false,
		isToggle = false,
		label,
		labelResolver,
		listener,
		placement
	} = options;
	const effectiveLabel = label ?? defaultButtonLabel(buttonName);
	const effectiveIcon = icon ?? getFeatureIcon(buttonName, placement);
	const effectiveLabelResolver = labelResolver ?? (() => label ?? defaultButtonLabel(buttonName));
	const effectivePlacement = getEffectivePlacement(placement, fullscreenPlacement);
	const selector = getPlacementSelector(effectivePlacement);
	// No menu gate here: menu readiness is owned by buttonPlacement.ensureReadiness(),
	// which every placement pass awaits once before any btn.add runs (placeFeatureButtons /
	// placeFeaturesByPriority), plus coreFeatures.register() at lifecycle init. Re-checking
	// it per add re-scheduled a duplicate featurePlayerManager retry loop on every button.
	// A deferred re-entry below only fires once its own placement target exists, so it never
	// needs to create the menu either.
	if (selector) {
		const cachedContainer = getCachedContainer(effectivePlacement);
		if (cachedContainer && !cachedContainer.isConnected) {
			// YouTube re-rendered the player controls; the cached placement container is detached.
			// Drop the cache so the probe below arms a deferral against the replacement instead of
			// skipping it and letting placeButton silently place the button into nothing.
			invalidateContainerCache();
		}
		if (!getCachedContainer(effectivePlacement)) {
			// Probe synchronously: when the placement target has not rendered, defer to
			// the mutation bus below rather than waiting inline, so stripped pages cost
			// nothing and live pages that render late are still placed when they appear.
			const element = document.querySelector(selector);
			if (!element) {
				// The placement target has not rendered yet. This is common when the feature is
				// enabled during page setup on live streams, whose player controls appear late.
				// Place the button as soon as the target shows up instead of giving up until the
				// next config change, which never comes when the stored config is already current.
				// The controls targets are nested inside the player chrome YouTube re-renders,
				// so the descendant scan is required to find them.
				// One armed deferral per button: an earlier arm for this name is superseded here,
				// so a single handle (and a single fire) can exist at a time.
				cancelPendingPlacement(buttonName);
				pendingPlacement.set(
					buttonName,
					subscribeToDomMutations(
						selector,
						() => {
							// The subscription is `once` and is spent on this delivery; drop the
							// handle before re-entering, which may arm its own.
							pendingPlacement.delete(buttonName);
							// The lifecycle that armed this deferral may have moved on - feature
							// disabled, button switched off - before the target rendered.
							if (!isButtonStillWanted(buttonName)) return;
							void addButton(options);
						},
						{ deep: true, once: true }
					)
				);
				return;
			}
		}
	}
	switch (effectivePlacement) {
		case "below_player":
		case "player_controls_left":
		case "player_controls_right": {
			const featureButton = getFeatureButton(buttonName);
			if (featureButton) removeButton(buttonName);
			const button = makeFeatureButton(
				buttonName,
				effectivePlacement,
				effectiveLabel,
				effectiveIcon as GetIconType<Name, Exclude<ButtonPlacement, "feature_menu">>,
				listener,
				isToggle,
				initialChecked
			);
			await placeButton(button, effectivePlacement, buttonName);
			break;
		}
		case "feature_menu": {
			const featureMenuItem = getFeatureMenuItem(buttonName);
			if (featureMenuItem) removeFeatureItemFromMenu(buttonName);
			if (effectiveIcon instanceof SVGSVGElement)
				await addFeatureItemToMenu(
					buttonName,
					effectiveLabel,
					effectiveIcon,
					listener,
					isToggle,
					initialChecked
				);
			break;
		}
	}
	trackButton(
		buttonName,
		placement,
		fullscreenPlacement,
		effectiveLabel,
		effectiveIcon,
		listener,
		isToggle,
		initialChecked,
		effectiveLabelResolver
	);
}

/**
 * Cancel every armed deferral. Navigation re-runs placement from scratch, so a deferral armed
 * against the page being left must not fire into the next one. Called from
 * `buttonPlacement.invalidateCache()`.
 */
export function cancelDeferredPlacements(): void {
	for (const unsubscribe of pendingPlacement.values()) unsubscribe();
	pendingPlacement.clear();
}

export function checkIfFeatureButtonExists(
	buttonName: AllButtonNames,
	placement: ButtonPlacement
): boolean {
	const root = getPlacementRoot(placement);
	if (!root) return false;
	if (placement === "feature_menu")
		return root.querySelector(`#${getFeatureIds(buttonName).featureMenuItemId}`) !== null;
	return root.querySelectorAll(`#${getFeatureButtonId(buttonName)}`).length > 0;
}

/** Returns the button or menu item element. Prefer name-based APIs (e.g. `updateFeatureButtonIconByName`) when possible. */
export function getFeatureButton(buttonName: AllButtonNames) {
	return (
		getFeatureMenuItem(buttonName) ??
		document.querySelector<HTMLButtonElement>(`#${getFeatureButtonId(buttonName)}`)
	);
}

export function modifyIconForLightTheme<T extends SVGSVGElement | ToggleIcon>(
	icon: T,
	overrideColor?: boolean
) {
	const color = overrideColor ? "#FFFFFF" : undefined;
	const target: SVGSVGElement | ToggleIcon = icon;
	if (isToggleIcon(target)) {
		applyThemeToSvg(target.on, color);
		applyThemeToSvg(target.off, color);
	} else {
		applyThemeToSvg(target, color);
	}
	return icon;
}

export function refreshAllLabels() {
	for (const [buttonName, info] of trackedButtons) {
		if (!info.labelResolver) continue;
		const newLabel = info.labelResolver();
		if (newLabel === info.label) continue;
		info.label = newLabel;
		const button = document.querySelector<HTMLButtonElement>(`#${getFeatureButtonId(buttonName)}`);
		if (button) {
			button.dataset.title = newLabel;
			const tooltip = document.getElementById(`yte-feature-${buttonName}-tooltip`);
			if (tooltip) tooltip.textContent = newLabel;
		}
		const menuItem = getFeatureMenuItem(buttonName);
		if (menuItem) {
			const { featureMenuItemLabelId } = getFeatureIds(buttonName);
			const labelEl = menuItem.querySelector<HTMLDivElement>(`#${featureMenuItemLabelId}`);
			if (labelEl) labelEl.textContent = newLabel;
		}
	}
}

export function removeButton(buttonName: AllButtonNames, placement?: ButtonPlacement): void;
export function removeButton<Name extends AllButtonNames>(
	buttonName: Name,
	placement?: ButtonPlacement
) {
	// A deferral armed for this button must not outlive the removal - even one for a button that
	// never landed, which has no tracked entry for the state below to release.
	cancelPendingPlacement(buttonName);
	const featureName = metadataRegistry.getButtonFeature(buttonName);
	if (!featureName) return;
	untrackButtonState(buttonName);
	if (trackedButtons.size === 0) {
		stopPlacementTracking();
	}
	if (placement === undefined) {
		const featureConfig = featureConfigManager.getLast(featureName);
		if (featureConfig) {
			placement = resolveButtonConfig(featureConfig, featureName, buttonName)?.placement;
		}
	}
	switch (placement) {
		case "below_player":
		case "player_controls_left":
		case "player_controls_right": {
			const buttons = document.querySelectorAll<HTMLButtonElement>(
				`#${getFeatureButtonId(buttonName)}`
			);
			if (buttons.length === 0) return;
			buttons.forEach((button) => button.remove());
			removeTooltip(`yte-feature-${buttonName}-tooltip`);
			break;
		}
		case "feature_menu": {
			removeFeatureItemFromMenu(buttonName);
			break;
		}
	}
}

export function updateButtonsIconColor() {
	const container = document.querySelector<HTMLDivElement>(`#${buttonContainerId}`);
	if (!container) return;
	const buttons = container.querySelectorAll<HTMLButtonElement>("button");
	for (const button of buttons) {
		const icon = button?.querySelector<SVGSVGElement>("svg");
		if (icon) void applyThemeToSvg(icon);
	}
}

export function updateFeatureButtonChecked(buttonName: AllButtonNames, checked: boolean) {
	const button = document.querySelector<HTMLButtonElement>(`#${getFeatureButtonId(buttonName)}`);
	if (button) setChecked(button, checked);
	const menuItem = getFeatureMenuItem(buttonName);
	if (menuItem) {
		menuItem.setAttribute("aria-checked", String(checked));
		menuItem.classList.toggle("ytp-menuitem-checked", checked);
	}
	updateTrackedButtonChecked(buttonName, checked);
}

/** Updates a button's icon by element reference. Prefer {@link updateFeatureButtonIconByName} when you have a button name. */
export function updateFeatureButtonIcon(button: HTMLButtonElement, icon: SVGElement) {
	button.replaceChildren(icon);
}

export function updateFeatureButtonIconByName(buttonName: AllButtonNames, icon: SVGElement) {
	const button = document.querySelector<HTMLButtonElement>(`#${getFeatureButtonId(buttonName)}`);
	if (button) button.replaceChildren(icon);
}

export function updateFeatureButtonTitle(buttonName: AllButtonNames, title: string) {
	const button = document.querySelector<HTMLButtonElement>(`#${getFeatureButtonId(buttonName)}`);
	if (button) {
		button.dataset.title = title;
		updateTrackedButtonLabel(buttonName, title);
		const tooltip = document.getElementById(`yte-feature-${buttonName}-tooltip`);
		if (tooltip) tooltip.textContent = title;
	}
}

export function updateFeatureMenuItemLabel(buttonName: AllButtonNames, label: string) {
	const menuItem = getFeatureMenuItem(buttonName);
	if (!menuItem) return;
	const { featureMenuItemLabelId } = getFeatureIds(buttonName);
	const labelEl = menuItem.querySelector<HTMLDivElement>(`#${featureMenuItemLabelId}`);
	if (labelEl) labelEl.textContent = label;
}

// ─── Private helpers ──────────────────────────────────────────────

function appendIcon(
	button: HTMLButtonElement,
	icon: SVGSVGElement | ToggleIcon,
	checked?: boolean
) {
	button.replaceChildren(isToggleIcon(icon) ? (checked ? icon.on : icon.off) : icon);
}

function applyThemeToSvg(svg: SVGSVGElement, forceColor?: "#000000" | "#FFFFFF") {
	const color = forceColor ?? getButtonColor();
	if (svg.hasAttribute("fill") && svg.getAttribute("fill") !== "none")
		svg.setAttribute("fill", color);
	if (svg.hasAttribute("stroke") && svg.getAttribute("stroke") !== "none")
		svg.setAttribute("stroke", color);
	const elements = svg.querySelectorAll("[fill]:not([fill='none']), [stroke]:not([stroke='none'])");
	for (const el of elements) {
		if (el.hasAttribute("fill")) el.setAttribute("fill", color);
		if (el.hasAttribute("stroke")) el.setAttribute("stroke", color);
	}
}

function buttonClickListener<
	Placement extends ButtonPlacement,
	Name extends AllButtonNames,
	Toggle extends boolean
>(
	buttonName: Name,
	button: HTMLButtonElement,
	icon: GetIconType<Name, Placement>,
	listener: ListenerType<Toggle>,
	isToggle: boolean
) {
	if (!isToggle) return listener();
	const newState = !getChecked(button);
	setChecked(button, newState);
	updateTrackedButtonChecked(buttonName, newState);
	const currentIcon: SVGSVGElement | ToggleIcon = icon;
	updateFeatureButtonIcon(
		button,
		isToggleIcon(currentIcon) ? (newState ? currentIcon.on : currentIcon.off) : currentIcon
	);
	listener(newState);
}

/** Cancel the armed deferral for one button, if one is armed. No-op when nothing is pending. */
function cancelPendingPlacement(buttonName: AllButtonNames): void {
	const unsubscribe = pendingPlacement.get(buttonName);
	if (!unsubscribe) return;
	pendingPlacement.delete(buttonName);
	unsubscribe();
}

/**
 * The label `addButton` falls back to: `pages.content.features.<buttonName>.button.label`, the
 * key every single-button feature ships. Multi-button features key their labels under their
 * feature's `buttons.<buttonName>` subtree and interpolate, so those call sites keep an explicit
 * `label` (and `labelResolver`) instead of this default.
 */
function defaultButtonLabel(buttonName: AllButtonNames): string {
	return window.i18nextInstance.t((translations) => {
		// The features tree is keyed per feature and only single-button features carry
		// `button.label` under their own name, so the dynamic read is narrowed to that shape.
		const features = translations.pages.content.features as unknown as Record<
			string,
			undefined | { button?: { label?: string } }
		>;
		return features[buttonName]?.button?.label ?? buttonName;
	});
}

function getChecked(button: HTMLButtonElement) {
	return button.getAttribute("aria-checked") === "true";
}

/**
 * Rebuilds buttons after a fullscreen/theater change. Groups by feature and places each
 * feature's buttons sequentially so siblings stay adjacent after the reposition.
 */
async function handleFullscreenChange() {
	const inFullscreen = isFullscreen();
	const buttonsByFeature = new Map<string, AllButtonNames[]>();
	for (const buttonName of trackedButtons.keys()) {
		const featureId = metadataRegistry.getButtonFeature(buttonName) ?? buttonName;
		const names = buttonsByFeature.get(featureId) ?? [];
		names.push(buttonName);
		buttonsByFeature.set(featureId, names);
	}

	for (const [, buttonNames] of buttonsByFeature) {
		for (const buttonName of buttonNames) {
			const info = trackedButtons.get(buttonName);
			if (!info) continue;
			const effectivePlacement =
				inFullscreen && info.fullscreenPlacement !== "same"
					? info.fullscreenPlacement
					: info.placement;
			if (effectivePlacement === info.currentEffectivePlacement) continue;

			if (info.currentEffectivePlacement !== "feature_menu") {
				const oldButton = document.querySelector<HTMLButtonElement>(
					`#${getFeatureButtonId(buttonName)}`
				);
				if (oldButton) {
					oldButton.remove();
					const tooltip = document.getElementById(`yte-feature-${buttonName}-tooltip`);
					if (tooltip) tooltip.remove();
				}
			} else {
				removeFeatureItemFromMenu(buttonName);
			}

			if (effectivePlacement !== "feature_menu") {
				const placementIcon = getFeatureIcon(buttonName, effectivePlacement);
				const button = makeFeatureButton(
					buttonName,
					effectivePlacement,
					info.label,
					placementIcon,
					info.listener,
					info.isToggle,
					info.checked
				);
				await placeButton(button, effectivePlacement, buttonName);
			} else {
				const menuIcon = getFeatureIcon(buttonName, "feature_menu");
				if (menuIcon instanceof SVGSVGElement) {
					await addFeatureItemToMenu(
						buttonName,
						info.label,
						menuIcon,
						info.listener,
						info.isToggle,
						info.checked
					);
				}
			}

			info.currentEffectivePlacement = effectivePlacement;
		}
	}
}

/**
 * True while the feature that owns this button still asks for it in config. The deferral outlives
 * the pass that armed it, so it has to re-check: a disable writes `enabled: false` (and a button
 * switched off in config resolves to `enabled: false`) without ever reaching `removeButton`,
 * because a button that never landed has no tracked entry to release.
 *
 * Tracked state cannot answer this on its own: `trackButton` runs only at the end of a successful
 * `addButton`, so a button whose first add is still pending has no tracked entry - "untracked" is
 * its normal state - and the removal branch in `buttonPlacement` only calls `removeButton` for a
 * button that was active before. The config is the only record of the want.
 */
function isButtonStillWanted(buttonName: AllButtonNames): boolean {
	const featureName = metadataRegistry.getButtonFeature(buttonName);
	if (!featureName) return false;
	// Unseeded means no config was ever written for a feature that is placing buttons; treat that
	// as "nobody asked" rather than letting a stale closure place a button.
	const config = featureConfigManager.getLast(featureName);
	if (!config) return false;
	// The same predicate the registry uses to decide whether a feature may run.
	if (!resolveEnabled(config)) return false;
	return resolveButtonConfig(config, featureName, buttonName)?.enabled !== false;
}

function makeFeatureButton<
	Name extends AllButtonNames,
	Placement extends ButtonPlacement,
	Toggle extends boolean
>(
	buttonName: Name,
	placement: Placement,
	label: string,
	icon: GetIconType<Name, Placement>,
	listener: ListenerType<Toggle>,
	isToggle: boolean,
	initialChecked = false
) {
	if (placement === "feature_menu")
		throw new Error("Cannot make a feature button for the feature menu");
	const featureName = metadataRegistry.getButtonFeature(buttonName);
	if (!featureName) throw new Error(`No feature found for button "${buttonName}"`);
	const existingButtons = document.querySelectorAll<HTMLButtonElement>(
		`#${getFeatureButtonId(buttonName)}`
	);
	if (existingButtons.length > 0) {
		existingButtons.forEach((btn) => btn.remove());
	}
	const button = createStyledElement({
		classlist: [
			"ytp-button",
			placement === "below_player"
				? "yte-button-below-player"
				: placement === "player_controls_right"
					? "yte-button-player-controls-right"
					: "yte-button-player-controls-left"
		],
		elementId: getFeatureButtonId(buttonName),
		elementType: "button"
	});
	button.dataset.title = label;
	// Names the button for the shared-container ordering in `insertInButtonOrder`.
	markButtonOrderTarget(button, buttonName);
	const { listener: tooltipListener, update } = createTooltip({
		direction: placement === "below_player" ? "down" : "up",
		element: button,
		featureName,
		id: `yte-feature-${buttonName}-tooltip`
	});
	icon = modifyIconForLightTheme(icon, placement !== "below_player");
	if (isToggle) {
		setChecked(button, initialChecked);
		appendIcon(button, icon, initialChecked);
	} else {
		appendIcon(button, icon);
	}
	eventManager.removeEventListener(button, "mouseover", featureName);
	eventManager.addEventListener(button, "mouseover", tooltipListener, featureName);
	eventManager.removeEventListener(button, "click", featureName);
	eventManager.addEventListener(
		button,
		"click",
		() => {
			buttonClickListener<Placement, Name, Toggle>(buttonName, button, icon, listener, isToggle);
			update();
		},
		featureName
	);
	return button;
}

function setChecked(button: HTMLButtonElement, value: boolean) {
	button.setAttribute("aria-checked", String(value));
}

function trackButton(
	buttonName: AllButtonNames,
	placement: ButtonPlacement,
	fullscreenPlacement: FullscreenPlacement,
	label: string,
	icon: SVGSVGElement | ToggleIcon,
	listener: ListenerType<boolean>,
	isToggle: boolean,
	initialChecked: boolean,
	labelResolver?: () => string
) {
	const effectivePlacement = getEffectivePlacement(placement, fullscreenPlacement);
	trackButtonState(
		buttonName,
		placement,
		fullscreenPlacement,
		label,
		icon,
		listener,
		isToggle,
		initialChecked,
		effectivePlacement,
		labelResolver
	);
	startPlacementTracking(() => {
		void handleFullscreenChange();
	});
}
