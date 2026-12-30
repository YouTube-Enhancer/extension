import type { Nullable } from "@/src/types";

import { metadataRegistry } from "@/src/features/_registry/featureMetadataRegistry";

/**
 * Attribute every element the extension places into a shared container carries, naming the button
 * it belongs to. Siblings are ordered by reading it back, which works for player-control buttons
 * and feature-menu items alike even though their element ids follow different patterns.
 */
export const buttonOrderAttribute = "data-yte-button-name";

/**
 * A button's position in a shared placement container as a lexicographic triple: the owning
 * feature's declared `buttonOrder`, then the feature id, then the button's index in its feature's
 * declared button list.
 *
 * The middle term is what makes the order reproducible. `buttonOrder` is optional, so features tie
 * or omit it entirely, and without a deterministic tiebreak the row would fall back to registration
 * order - the order concurrent chunk imports happened to finish, which differs on every page load.
 * The last term keeps siblings adjacent in their declared order even when only one of them is
 * re-added after a controls re-render.
 */
export type ButtonOrderKey = [featureOrder: number, featureId: string, buttonIndex: number];

export function compareButtonOrderKeys(a: ButtonOrderKey, b: ButtonOrderKey): number {
	if (a[0] !== b[0]) return a[0] - b[0];
	if (a[1] !== b[1]) return a[1] < b[1] ? -1 : 1;
	return a[2] - b[2];
}

export function getButtonOrderKey(buttonName: string): ButtonOrderKey {
	const featureId = metadataRegistry.getButtonFeature(buttonName);
	if (!featureId) return [0, "", 0];
	const declaredNames = metadataRegistry.getButtonNamesForFeature(featureId) ?? [];
	const buttonIndex = declaredNames.indexOf(buttonName);
	return [
		metadataRegistry.get(featureId)?.buttonOrder ?? 0,
		featureId,
		buttonIndex === -1 ? 0 : buttonIndex
	];
}

/**
 * Inserts `element` at its declared position among the already-placed siblings carrying
 * {@link buttonOrderAttribute}, instead of appending it. Returns false when the container holds no
 * tagged sibling yet, so the caller keeps its own anchor (the end of the container, or the time
 * display in the left controls).
 *
 * Ordering by declaration rather than arrival is what keeps a row stable. Buttons land in
 * different waves: chunk import order, a deferred placement firing once its target renders, a
 * controls re-render that re-adds only the missing ones. A blind append made the visible order
 * equal to whichever wave happened to run first.
 */
export function insertInButtonOrder(
	container: HTMLElement,
	element: HTMLElement,
	buttonName: string
): boolean {
	const key = getButtonOrderKey(buttonName);
	let lastTagged: Nullable<Element> = null;
	for (const child of Array.from(container.children)) {
		const siblingName = child.getAttribute(buttonOrderAttribute);
		if (!siblingName) continue;
		lastTagged = child;
		if (compareButtonOrderKeys(getButtonOrderKey(siblingName), key) > 0) {
			container.insertBefore(element, child);
			return true;
		}
	}
	if (!lastTagged) return false;
	lastTagged.after(element);
	return true;
}

/** Tags an element so {@link insertInButtonOrder} can place it and its siblings by declaration. */
export function markButtonOrderTarget(element: Element, buttonName: string): void {
	element.setAttribute(buttonOrderAttribute, buttonName);
}
