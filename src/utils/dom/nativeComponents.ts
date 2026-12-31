/**
 * YouTube's framework renders, themes and animates yt-button-view-model elements; this module only supplies the
 * props. Do not attach listeners or long-lived state to a host: YouTube can re-create it on a re-render, and only the
 * props survive. Handle clicks with a delegated listener in the feature, and use the buttonOverrides prop for
 * transient visual state.
 */

import type { Nullable } from "@/src/types";

import { findInObjectTree } from "@/src/utils/misc";

export type ButtonViewModelVariant = {
	buttonSize: string;
	state: string;
	style: string;
	type: string;
};

export type LockupData = ReturnType<
	NonNullable<NonNullable<YtLockupViewModelElement["rawProps"]>["data"]>
>;

// The custom svg must be monochrome.
export type NativeButtonIcon = NativeIconName | { svg: string };

/**
 * Icon names verified against YouTube's icon set. A wrong name renders an empty button with no error, so extend the
 * union only with names you have verified.
 */
export type NativeIconName = "CHECK_CIRCLE_THICK" | "WATCH_LATER";

export interface YtButtonViewModelElement extends HTMLElement {
	buttonOverrides?: Record<string, unknown>;
	rawProps?: {
		classes: string;
		data: Record<string, unknown>;
	};
}

export interface YtLockupViewModelElement extends HTMLElement {
	rawProps?: {
		data?: () => {
			contentId?: string;
			contentType?: string;
			metadata?: Record<string, unknown>;
		};
	};
}

// The lockup's rendered DOM, probed on a signed-in subscriptions feed (2026-12).
const LOCKUP_HOST_SELECTOR = ".ytLockupViewModelHost";
const LOCKUP_CONTENT_ID_CLASS_PREFIX = "content-id-";
const LOCKUP_THUMBNAIL_LINK_SELECTOR = "a.ytLockupViewModelContentImage";

// Innertube buttonViewModel enum values.
const FALLBACK_VARIANT: ButtonViewModelVariant = {
	buttonSize: "BUTTON_VIEW_MODEL_SIZE_DEFAULT",
	state: "BUTTON_VIEW_MODEL_STATE_ACTIVE",
	style: "BUTTON_VIEW_MODEL_STYLE_MONO",
	type: "BUTTON_VIEW_MODEL_TYPE_TEXT"
};

/**
 * Classifies a lockup's thumbnail link from the URL alone (the rawProps-less fallback).
 * A video watched inside a playlist links /watch?v=X&list=Y - the v param is what makes it a
 * video, not the absence of list; the one exception is a mix (RD) list, which is a non-video.
 * Returns null when the href cannot be parsed or says nothing conclusive, so the caller can
 * re-evaluate later instead of guessing.
 */
export function classifyLockupHref(href: string, origin: string): Nullable<"playlist" | "video"> {
	let url: URL;
	try {
		url = new URL(href, origin);
	} catch {
		return null;
	}
	if (url.pathname === "/watch") {
		if (!url.searchParams.has("v")) return null;
		/**
		 * A mix lockup links /watch?v=X&list=RD...&start_radio=1 (observed 2026-12 on the home
		 * feed). RD is YouTube's auto-generated radio/mix list id, so the row is a mix, not a
		 * video, and the consumer permanently skips this conclusive non-video. Real playlist ids
		 * (PL, UU, OL, ...) mean a video watched inside a playlist, which must stay "video".
		 */
		if (url.searchParams.get("list")?.startsWith("RD")) return "playlist";
		return "video";
	}
	return "playlist";
}

export function createNativeButton({
	accessibilityText,
	className,
	icon,
	tooltip,
	variant
}: {
	accessibilityText: string;
	className: string;
	icon: NativeButtonIcon;
	tooltip: string;
	variant?: Partial<ButtonViewModelVariant>;
}): YtButtonViewModelElement {
	const host = document.createElement("yt-button-view-model") as YtButtonViewModelElement;
	/**
	 * A custom icon works through a stylesheet keyed on a host class. Both survive a YouTube re-render: the
	 * stylesheet never leaves, and the classes prop re-applies the class.
	 */
	const classes =
		typeof icon === "object" ? `${className} ${ensureCustomIconClass(icon.svg)}` : className;
	/**
	 * The classes prop puts the class on the host after the render. Setting it now as well lets the caller's
	 * selectors match in the frames before the first render.
	 */
	host.className = classes;
	host.rawProps = {
		classes,
		data: {
			...FALLBACK_VARIANT,
			...variant,
			accessibilityText,
			/**
			 * A custom icon needs a placeholder name so YouTube still renders the icon wrapper. The custom-icon
			 * stylesheet hides the placeholder and draws the custom svg.
			 */
			iconName: typeof icon === "object" ? "WATCH_LATER" : icon,
			tooltip
		}
	};
	return host;
}

// Use this with renderer data, e.g. a Polymer element's data property.
export function findButtonVariantInData(root: unknown): Partial<ButtonViewModelVariant> {
	return (
		findInObjectTree(
			root,
			(node) => {
				const buttonViewModel = node.buttonViewModel as Partial<ButtonViewModelVariant> | undefined;
				return buttonViewModel && (buttonViewModel.style || buttonViewModel.type)
					? pickVariant(buttonViewModel)
					: null;
			},
			8
		) ?? {}
	);
}

export function isNativeButtonComponentAvailable(): boolean {
	return typeof customElements.get("yt-button-view-model") === "function";
}

/**
 * Reads a lockup's content id and type. Older lockups expose their props through `rawProps.data()`. Newer ones
 * (signal-based, seen 2026-12 on signed-in feeds) leave `rawProps` empty, so the read falls back to the DOM the
 * lockup renders: the `content-id-<id>` class on its host div and the thumbnail link. Returns null while neither is
 * readable, since the lockup can hydrate on a later pass.
 */
export function readLockupData(lockup: Element): Nullable<LockupData> {
	const { rawProps } = lockup as YtLockupViewModelElement;
	if (typeof rawProps?.data === "function") return rawProps.data();
	return readLockupDataFromDom(lockup);
}

/**
 * Polymer applies scoped CSS through classes on a host's children, such as "style-scope ytd-menu-renderer". Reading
 * them from a sibling gives a new element the same scoped styles and spacing. The yte- filter keeps our own marker
 * classes off the copy.
 */
export function readScopeClasses(sibling: Element): string {
	return [...sibling.classList].filter((name) => !name.startsWith("yte-")).join(" ");
}

export function setNativeButtonBusy(host: YtButtonViewModelElement, busy: boolean) {
	host.buttonOverrides = busy ? { state: "BUTTON_VIEW_MODEL_STATE_DISABLED" } : {};
}

/**
 * Waits for YouTube to register the component, which on a slow load can happen after us. Resolves false after the
 * timeout so the caller can degrade instead of waiting forever.
 */
export function waitForNativeButtonComponent(timeout = 10000): Promise<boolean> {
	if (isNativeButtonComponentAvailable()) return Promise.resolve(true);
	return new Promise((resolve) => {
		let settled = false;
		let timer: number | undefined;
		const settle = (value: boolean) => {
			if (settled) return;
			settled = true;
			if (timer !== undefined) {
				clearTimeout(timer);
				timer = undefined;
			}
			resolve(value);
		};
		timer = window.setTimeout(() => settle(false), timeout);
		void customElements.whenDefined("yt-button-view-model").then(() => settle(true));
	});
}

const customIconClasses = new Map<string, string>();

function ensureCustomIconClass(svg: string): string {
	const known = customIconClasses.get(svg);
	if (known) return known;
	const iconClass = `yte-native-icon-${customIconClasses.size}`;
	customIconClasses.set(svg, iconClass);
	const style = document.createElement("style");
	// The mask uses currentcolor, so the icon follows the theme like a native icon.
	style.textContent = `
.${iconClass} .ytSpecButtonShapeNextIcon > * {
	display: none;
}
.${iconClass} .ytSpecButtonShapeNextIcon::before {
	background-color: currentcolor;
	content: "";
	display: block;
	height: 24px;
	mask-image: url("data:image/svg+xml,${encodeURIComponent(svg)}");
	mask-position: center;
	mask-repeat: no-repeat;
	mask-size: contain;
	width: 24px;
}`;
	document.head.appendChild(style);
	return iconClass;
}

/**
 * Keeps only the keys that have a value. A key set to undefined wins in an object spread and would wipe the target's
 * defaults.
 */
function pickVariant(source: Partial<ButtonViewModelVariant>): Partial<ButtonViewModelVariant> {
	const { buttonSize, state, style, type } = source;
	return Object.fromEntries(
		Object.entries({ buttonSize, state, style, type }).filter(([, value]) => Boolean(value))
	);
}

function readLockupDataFromDom(lockup: Element): Nullable<LockupData> {
	const host = lockup.querySelector(LOCKUP_HOST_SELECTOR);
	const contentId = [...(host?.classList ?? [])]
		.find((name) => name.startsWith(LOCKUP_CONTENT_ID_CLASS_PREFIX))
		?.slice(LOCKUP_CONTENT_ID_CLASS_PREFIX.length);
	if (!contentId) return null;
	const href = lockup.querySelector(LOCKUP_THUMBNAIL_LINK_SELECTOR)?.getAttribute("href");
	if (!href) return { contentId };
	const kind = classifyLockupHref(href, location.origin);
	if (kind === null) return { contentId };
	// A playlist lockup's thumbnail links its first video (/watch?v=...&list=PL...), so the href alone
	// reads as a video; the content-id gives it away (a playlist id, not an 11-char video id). Only a
	// video-id content id may take the conclusive VIDEO verdict - playlist-resident videos carry one.
	const contentType =
		kind === "video" && /^[\w-]{11}$/.test(contentId)
			? "LOCKUP_CONTENT_TYPE_VIDEO"
			: "LOCKUP_CONTENT_TYPE_PLAYLIST";
	return { contentId, contentType };
}
