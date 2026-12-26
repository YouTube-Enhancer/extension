import browser from "webextension-polyfill";

import {
	parseCustomCssCode,
	WEBSITE_BRIDGE_APPLY_MESSAGE_TYPE,
	WEBSITE_BRIDGE_REQUEST_EVENT,
	WEBSITE_BRIDGE_RESULT_EVENT
} from "@/src/utils/customCssApply";

/**
 * Bridges the project website's "Use in extension" button to the background on pages where the
 * website itself cannot message the extension (Firefox has no page-side `runtime.sendMessage`,
 * and an unpacked Chromium build's ID differs from the store ID the website tries). Injected by
 * the manifest only on the website's snippet pages: a button click dispatches the request event
 * on `window` (DOM events cross the page/isolated-world boundary, the JS APIs do not), this
 * script forwards the code to the background, and the result event answers the button. The
 * background re-validates the sender origin, the message shape, and the code before storing
 * anything; this script adds no trust of its own. The latch keeps a repeat injection in the same
 * document from registering a second listener.
 */
const bridgeGlobal = globalThis as { __yteWebsiteBridge?: boolean };
if (bridgeGlobal.__yteWebsiteBridge !== true) {
	bridgeGlobal.__yteWebsiteBridge = true;
	window.addEventListener(WEBSITE_BRIDGE_REQUEST_EVENT, (event) => {
		const { detail } = event as CustomEvent<{ code?: unknown; requestId?: unknown }>;
		const requestId = typeof detail?.requestId === "string" ? detail.requestId : null;
		const code = parseCustomCssCode(detail?.code);
		if (requestId === null || code === null) return;
		void (async () => {
			let ok = false;
			try {
				const response = await browser.runtime.sendMessage({
					code,
					requestId,
					type: WEBSITE_BRIDGE_APPLY_MESSAGE_TYPE
				});
				ok =
					typeof response === "object" &&
					response !== null &&
					(response as { ok?: unknown }).ok === true;
			} catch {
				ok = false;
			}
			window.dispatchEvent(
				new CustomEvent(WEBSITE_BRIDGE_RESULT_EVENT, { detail: { ok, requestId } })
			);
		})();
	});
}
