import { useEffect } from "react";

import type { Nullable } from "@/src/types";

/**
 * The options and popup pages keep their hover copy in `title` attributes, which the OS
 * renders outside the page: slow to appear, unthemeable, and invisible to screenshots.
 * Every title moves to `data-yte-tooltip` up front, so the native tooltip never fires and
 * selectors meet one stable attribute instead of one that vanishes on first hover; a
 * MutationObserver migrates the titles React adds later (gated rows, remounts, prop
 * changes - our own removals report a null value and are ignored). One styled bubble shows
 * the copy on hover and keyboard focus, placed like the player button tooltips. The code
 * editor keeps its own native titles.
 */
export default function useTitleTooltips(): void {
	useEffect(() => {
		const isEditorOwned = (element: Element): boolean =>
			element.closest('[class*="monaco"]') !== null;

		const migrate = (root: ParentNode): void => {
			const candidates: Element[] = [];
			if (root instanceof Element && root.matches("[title]")) candidates.push(root);
			candidates.push(...root.querySelectorAll("[title]"));
			for (const element of candidates) {
				if (!(element instanceof HTMLElement) || isEditorOwned(element)) continue;
				const title = element.getAttribute("title");
				if (!title || !title.trim()) continue;
				element.setAttribute("data-yte-tooltip", title);
				element.removeAttribute("title");
				// A focusable control with no other name keeps one for screen readers.
				if (
					element.matches("button, input, select, textarea, a[href], [tabindex]") &&
					!element.getAttribute("aria-label") &&
					!(element.textContent ?? "").trim()
				) {
					element.setAttribute("aria-label", title);
				}
			}
		};

		migrate(document);

		const observer = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				if (mutation.type === "attributes") {
					// Whether a title is present (not what it became) is all migration needs:
					// our own removals find nothing to migrate and stop the cycle.
					const { target } = mutation;
					if (target instanceof Element) migrate(target);
				} else {
					for (const node of mutation.addedNodes) {
						if (node instanceof Element) migrate(node);
					}
				}
			}
		});
		observer.observe(document.body, {
			attributeFilter: ["title"],
			attributes: true,
			childList: true,
			subtree: true
		});

		let bubble = document.getElementById("yte-hover-tooltip");
		if (!bubble) {
			bubble = document.createElement("div");
			bubble.id = "yte-hover-tooltip";
			// YouTube's tooltip gray rather than the player's near-black: the box has to read
			// as a tooltip on the light page (#f5f5f5) and the dark one (#181a1b) alike, and
			// #1c1c1c disappears into the dark background. Utilities this bundle scans.
			bubble.className =
				"pointer-events-none fixed z-[2147483646] max-w-[min(320px,calc(100vw-16px))] rounded-lg bg-[#3c4043] px-[9px] py-[5px] text-[13px] font-medium leading-[15px] text-[#eee] whitespace-normal break-words shadow-[0_1px_3px_rgba(0,0,0,0.45)]";
			bubble.style.visibility = "hidden";
			document.body.appendChild(bubble);
		}
		const tip = bubble;

		// The anchor the bubble was last shown for. Chromium does not reliably fire mouseout for
		// a node that gets removed, so an unmounted anchor (gated row, filtered list, section
		// change) is the one hide trigger no mouse event reports.
		let anchor: Nullable<HTMLElement> = null;
		let anchorWatcher: Nullable<MutationObserver> = null;
		const stopWatchingAnchor = (): void => {
			anchorWatcher?.disconnect();
			anchorWatcher = null;
			anchor = null;
		};

		const hide = (): void => {
			stopWatchingAnchor();
			tip.style.visibility = "hidden";
		};

		// Parent-scoped on purpose: an observer rooted at the anchor cannot see its own removal
		// (the same class of gap as removeRedirect's `#items` root), so the parent's childList is
		// the only place the anchor's disappearance shows up.
		const watchAnchor = (element: HTMLElement): void => {
			// The same anchor re-showing on each mouseover keeps its watcher.
			if (anchor === element) return;
			stopWatchingAnchor();
			anchor = element;
			const { parentElement } = element;
			// No parent to observe from: the next mouse event hides the bubble; never poll.
			if (!parentElement) return;
			anchorWatcher = new MutationObserver(() => {
				if (anchor && anchor.isConnected === false) hide();
			});
			anchorWatcher.observe(parentElement, { childList: true });
		};

		const showFor = (element: HTMLElement, pointer?: { x: number; y: number }): void => {
			migrate(element); // backstop for anything the observer has not seen
			const text = element.getAttribute("data-yte-tooltip");
			if (!text) {
				hide();
				return;
			}
			tip.textContent = text;
			tip.style.visibility = "hidden"; // laid out for measuring, not shown yet
			const rect = element.getBoundingClientRect();
			const box = tip.getBoundingClientRect();
			const gap = 6;
			const pad = 8;
			// Anchored under the pointer like the native title tooltip, so the bubble sits
			// where the user is actually pointing; keyboard focus has no pointer and falls
			// back to the element's own box.
			const anchorX = pointer ? pointer.x : rect.left;
			const anchorY = pointer ? pointer.y : rect.bottom;
			// The pointer glyph extends below its hotspot: clear it fully so the bubble
			// never slides under the drawn arrow (screenshots carry no cursor).
			const belowGap = pointer ? 24 : gap;
			let left = anchorX;
			// Never cover the element the bubble describes: below both the pointer and the
			// element's own bottom edge, so even a tall row cannot swallow its lower half.
			let top = Math.max(anchorY + belowGap, rect.bottom + gap);
			if (top + box.height > window.innerHeight - pad) {
				top = Math.min(anchorY - box.height - gap, rect.top - box.height - gap);
			}
			left = Math.min(Math.max(left, pad), Math.max(pad, window.innerWidth - box.width - pad));
			top = Math.min(Math.max(top, pad), Math.max(pad, window.innerHeight - box.height - pad));
			tip.style.left = `${left}px`;
			tip.style.top = `${top}px`;
			tip.style.visibility = "visible";
			// The bubble is up: the anchor unmounting must hide it (see watchAnchor).
			watchAnchor(element);
		};

		const titled = (event: Event): Nullable<HTMLElement> => {
			const { target } = event;
			if (!(target instanceof Element)) return null;
			const element = target.closest<HTMLElement>("[title], [data-yte-tooltip]");
			return element && !isEditorOwned(element) ? element : null;
		};
		const over = (event: Event): void => {
			const element = titled(event);
			if (element) {
				showFor(
					element,
					event instanceof MouseEvent ? { x: event.clientX, y: event.clientY } : undefined
				);
			} else {
				hide();
			}
		};
		const out = (event: Event): void => {
			// Leaving the window: there is nothing to move on to.
			if (event instanceof MouseEvent && !(event.relatedTarget instanceof Node)) hide();
		};
		const focusIn = (event: Event): void => {
			const element = titled(event);
			if (element) showFor(element);
			else hide();
		};
		// A press clears the bubble: a resting cursor would otherwise keep it up, and tests
		// click an element before asserting on text its title could duplicate.
		const press = (): void => hide();
		const scroll = (): void => hide();

		document.addEventListener("mouseover", over);
		document.addEventListener("mouseout", out);
		document.addEventListener("focusin", focusIn);
		document.addEventListener("focusout", hide);
		document.addEventListener("mousedown", press);
		window.addEventListener("scroll", scroll, true);

		return () => {
			observer.disconnect();
			stopWatchingAnchor();
			document.removeEventListener("mouseover", over);
			document.removeEventListener("mouseout", out);
			document.removeEventListener("focusin", focusIn);
			document.removeEventListener("focusout", hide);
			document.removeEventListener("mousedown", press);
			window.removeEventListener("scroll", scroll, true);
			tip.remove();
		};
	}, []);
}
