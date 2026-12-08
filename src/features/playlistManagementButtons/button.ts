import type { FeatureName } from "@/src/events/EventManager";

import "./button.css";

import type { TSelectorFunc } from "@/src/types";

import { type IconData, type IconShape, playlistSpinnerIcon } from "@/src/icons";
import { createSVGElement } from "@/src/utils/dom/elements";
import { createTooltip } from "@/src/utils/dom/tooltip";

interface ActionButtonConfig {
	className: string;
	featureName: FeatureName;
	icon: IconData;
	iconColor?: string;
	iconSize?: number;
	onClick: () => Promise<void>;
	translationError: TSelectorFunc;
	translationHover: TSelectorFunc;
	translationProcessing: TSelectorFunc;
}

interface IconRenderOptions {
	color?: string;
	size?: number | string;
	style?: Record<string, string>;
}

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

export function createActionButton({
	className,
	featureName,
	icon,
	iconColor = "white",
	iconSize = 18,
	onClick,
	translationError,
	translationHover,
	translationProcessing
}: ActionButtonConfig): HTMLButtonElement {
	const button = document.createElement("button");
	button.append(createIconSvg(icon, { color: iconColor, size: iconSize }));
	button.className = className + " yte-action-button";
	button.title = window.i18nextInstance.t(translationHover);

	button.onclick = async () => {
		const { title: originalTitle } = button;
		// Snapshot child nodes, not markup: re-parsing an HTML string would be a Trusted Types sink.
		const originalChildren = [...button.childNodes];
		button.disabled = true;
		button.title = window.i18nextInstance.t(translationProcessing);
		button.replaceChildren(createIconSvg(playlistSpinnerIcon, { size: iconSize }));
		button.classList.add("yte-spinning");
		// The native title tooltip is OS-rendered: it never appears in a screenshot, and not
		// until hover either. Mirror the error path below and show the processing message as a
		// DOM tooltip for the duration of the request.
		const { listener: showProcessing, remove: removeProcessing } = createTooltip({
			element: button,
			featureName,
			id: `yte-feature-${featureName}-tooltip`
		});
		button.dataset.title = button.title;
		showProcessing();
		let failed = false;

		try {
			await onClick();
		} catch (error) {
			failed = true;
			const { listener } = createTooltip({
				element: button,
				featureName,
				id: `yte-feature-${featureName}-tooltip`
			});
			button.dataset.title = `${window.i18nextInstance.t(translationError)}: ${error instanceof Error ? error.message : String(error)}`;
			listener();
		} finally {
			// On failure the error tooltip owns the shared id; removing it here would wipe the
			// message the user is still reading.
			if (!failed) removeProcessing();
			button.disabled = false;
			button.replaceChildren(...originalChildren);
			button.title = originalTitle;
			button.classList.remove("yte-spinning");
		}
	};

	return button;
}

/**
 * Builds the `<svg>` for static icon data (its shape tree, the fixed stroke/fill defaults, size
 * and color) through DOM APIs instead of an HTML string, so no Trusted Types policy is required
 * to insert it.
 */
export function createIconSvg(icon: IconData, options: IconRenderOptions): SVGSVGElement {
	const { color, size, style } = options;
	const colorAttribute = color === undefined ? {} : { color };
	const svg = createSVGElement("svg", {
		...icon.attr,
		...colorAttribute,
		fill: "currentColor",
		height: size || "1em",
		stroke: "currentColor",
		"stroke-width": "0",
		width: size || "1em"
	});
	svg.setAttribute("xmlns", SVG_NAMESPACE);
	Object.assign(svg.style, { ...colorAttribute, ...style });
	appendIconShapes(svg, icon.shapes);
	return svg;
}

/**
 * Appends an icon's static shape tree as real DOM nodes. Markup strings are never parsed:
 * `innerHTML`, `<template>.innerHTML` and `DOMParser.parseFromString` are all Trusted Types
 * sinks on pages that enforce `require-trusted-types-for 'script'`.
 */
function appendIconShapes(parent: Element, shapes: readonly IconShape[]): void {
	for (const { attr, children, tag } of shapes) {
		const shape = document.createElementNS(SVG_NAMESPACE, tag);
		if (attr) {
			for (const name of Object.keys(attr)) {
				shape.setAttribute(name, String(attr[name]));
			}
		}
		if (children) appendIconShapes(shape, children);
		parent.appendChild(shape);
	}
}
