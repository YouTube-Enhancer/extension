import { type RefObject, useLayoutEffect, useState } from "react";

import type { Nullable } from "@/src/types";

export type MenuPlacement = { maxHeight: number; side: "above" | "below" };

/** Marks the settings page's sticky header and footer, which a menu must not open underneath. */
export const stickyEdgeAttribute = "data-sticky-edge";
const GAP = 8;

/**
 * Chooses whether a menu opens below or above its anchor and how tall it may be, using the room
 * between the anchor and the page's sticky header and footer. A menu floats over the page instead
 * of pushing it down, so it never moves the settings around it. Re-measured on scroll and resize
 * while open.
 */
export default function useMenuPlacement(
	anchorRef: RefObject<Nullable<HTMLElement>>,
	isOpen: boolean,
	preferredHeight = 240
): MenuPlacement {
	const [placement, setPlacement] = useState<MenuPlacement>({
		maxHeight: preferredHeight,
		side: "below"
	});
	useLayoutEffect(() => {
		if (!isOpen) return;
		const measure = () => {
			const anchor = anchorRef.current?.getBoundingClientRect();
			if (!anchor) return;
			const top =
				document.querySelector(`[${stickyEdgeAttribute}="top"]`)?.getBoundingClientRect().bottom ??
				0;
			const bottom =
				document.querySelector(`[${stickyEdgeAttribute}="bottom"]`)?.getBoundingClientRect().top ??
				window.innerHeight;
			const below = bottom - anchor.bottom - GAP;
			const above = anchor.top - top - GAP;
			const side = below >= preferredHeight || below >= above ? "below" : "above";
			const room = side === "below" ? below : above;
			setPlacement({ maxHeight: Math.max(80, Math.min(preferredHeight, room)), side });
		};
		measure();
		window.addEventListener("scroll", measure, true);
		window.addEventListener("resize", measure);
		return () => {
			window.removeEventListener("scroll", measure, true);
			window.removeEventListener("resize", measure);
		};
	}, [anchorRef, isOpen, preferredHeight]);
	return placement;
}
