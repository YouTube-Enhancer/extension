import { createFeature } from "@/src/features/_registry/createFeature";

import { metadata } from "./index.metadata";

export default createFeature({
	...metadata,
	onDisable: () => {
		const style = document.getElementById("yte-hide-scroll-bar");
		if (style) style.remove();
	},
	onEnable: () => {
		if (document.getElementById("yte-hide-scroll-bar")) return;
		const style = document.createElement("style");
		// Why the fullscreen block exists: GTK overlay scrollbars (Firefox on Linux) ignore the
		// web-level hiding above (scrollbar-width and ::-webkit-scrollbar), so the document
		// scrollbar reappears in fullscreen for as long as the viewport is scrollable and is drawn
		// over the video; forcing the document non-scrollable during fullscreen is the
		// cross-browser-safe fix (Windows Chrome cannot reproduce the report because the fullscreen
		// element there already covers the document scrollbar). Probe-verified native state on
		// current YouTube: computed overflow on html in fullscreen is visible/visible, which is the
		// gap the scrollbar shows through, and entering fullscreen sets document.fullscreenElement
		// to the <html> element itself, so html:has(:fullscreen) does not match (an element is not
		// its own descendant) and html:fullscreen is the selector that actually matches; the body
		// selectors and ytd-app[fullscreen] are belt-and-suspenders for builds/browsers that
		// fullscreen the player or ytd-app instead. Pure CSS in this injected style means
		// fullscreen entry and exit apply and revert automatically, with no fullscreenchange
		// listener. Interaction with restoreFullscreenScrolling: its class
		// .yte-ytd-app-restore-fullscreen-scrolling sits on ytd-app, which is a descendant of both
		// html and body, so the html/body selectors below carry
		// :not(:has(.yte-ytd-app-restore-fullscreen-scrolling)) and stand down whenever that class
		// is present. The guard is needed because restore's own
		// .yte-ytd-app-restore-fullscreen-scrolling[fullscreen] rule lives on ytd-app and cannot
		// contest html:fullscreen (the probe above says the fullscreen element is <html> itself),
		// so without it the document scroll chain stayed locked and restored scrolling was blocked
		// at the html level even with both features on. ytd-app[fullscreen] stays unguarded:
		// specificity already favors .yte-ytd-app-restore-fullscreen-scrolling[fullscreen] there,
		// so restore still wins on ytd-app. With the class absent (restore feature off or not yet
		// applied) the selectors match exactly as before, so the GTK fix is untouched. The guard is
		// dominant-safe: harmless where scrolling already worked, fixes the blocked case, so a
		// browser re-verification is optional rather than required.
		style.textContent = `
		::-webkit-scrollbar {
			width: 0px;
			height: 0px;
		}
		/*
		 * Web-level hiding, verified in the Linux/GVM probe (Ubuntu, Firefox
		 * 154, overlay scrollbars on): scrollbar-width plus scrollbar-color
		 * suppress the bar EVEN on a scrollable box - the reporter's GTK
		 * analysis assumed this could never work, which is why their fix
		 * reached for overflow:hidden instead. Scoped to the three boxes that
		 * can scroll: html (the document), body, and ytd-app - the latter is
		 * the box restoreFullscreenScrolling makes scrollable in fullscreen
		 * and it was never styled here before, which is why its bar was the
		 * only one that ever painted over the fullscreen video. With these,
		 * scrolling keeps working everywhere while no bar paints, so both
		 * features keep their promise when enabled together.
		 */
		html,
		body,
		ytd-app {
			scrollbar-width: none;
			scrollbar-color: transparent transparent;
		}
		html:fullscreen:not(:has(.yte-ytd-app-restore-fullscreen-scrolling)),
		html:has(:fullscreen):not(:has(.yte-ytd-app-restore-fullscreen-scrolling)),
		body:fullscreen:not(:has(.yte-ytd-app-restore-fullscreen-scrolling)),
		body:has(:fullscreen):not(:has(.yte-ytd-app-restore-fullscreen-scrolling)),
		ytd-app[fullscreen] {
			overflow: hidden !important;
		}
	`;
		style.id = "yte-hide-scroll-bar";
		document.head.appendChild(style);
	}
});
