import type {
	ActionMessage,
	ContentSendOnlyMessageMappings,
	ContentToBackgroundSendOnlyMessageMappings,
	ExtensionSendOnlyMessageMappings,
	MessageMappings,
	Messages,
	MessageSource,
	SendDataMessage
} from "@/src/types";

export { createMessageBus, MessageBus } from "./bus";
export type { MessageHandler } from "./bus";

export const MESSAGE_ORIGIN = "yte-messaging" as const;

let messageSequence = 0;

/**
 * Sends a message from the content
 * @param type - The type of the message to send.
 * @param action - The action of the message
 * @param data - The message data.
 * @returns A promise that resolves to the response data.
 */
export function sendContentMessage<T extends keyof MessageMappings, D>(
	type: T,
	action: MessageMappings[keyof MessageMappings]["request"]["action"],
	data?: D
): Promise<void> {
	const message = {
		action,
		data,
		origin: MESSAGE_ORIGIN,
		sequence: ++messageSequence,
		source: "content",
		type
	};
	return new Promise((resolve) => {
		window.postMessage(message, "*");
		resolve();
	});
}
/**
 * Sends a content send-only message.
 * @param type - The type of the message to send.
 * @param data - The message data.
 */
export function sendContentOnlyMessage<T extends keyof ContentSendOnlyMessageMappings>(
	type: T,
	data: ContentSendOnlyMessageMappings[T]["data"]
) {
	const message: SendDataMessage<"send_data", "content", T, typeof data> = {
		action: "send_data",
		data,
		origin: MESSAGE_ORIGIN,
		sequence: ++messageSequence,
		source: "content",
		type
	};
	window.postMessage(message, "*");
}
/**
 * Sends a content message to the background.
 *
 * @param {T} type - The type of the content message.
 * @param {ContentToBackgroundSendOnlyMessageMappings[T]["data"]} data - The data of the content message.
 * @return {Promise<void>} A promise that resolves when the message is sent.
 */
export function sendContentToBackgroundMessage<
	T extends keyof ContentToBackgroundSendOnlyMessageMappings
>(type: T, data?: ContentToBackgroundSendOnlyMessageMappings[T]["data"]): Promise<void> {
	const message: ActionMessage<T, typeof data> = {
		action: "request_action",
		data,
		origin: MESSAGE_ORIGIN,
		sequence: ++messageSequence,
		source: "content",
		type
	};
	return new Promise((resolve) => {
		window.postMessage(message, "*");
		resolve();
	});
}
/**
 * Page-world slot the on-demand Innertube chunk registers its factory on (see
 * `src/pages/innertube/index.ts`). Joins `window.__yteEmbeddedActiveId` as page-world state —
 * same naming convention, same "the embedded script owns it" rule.
 */
export const INNERTUBE_CHUNK_SLOT = "__yteInnertube";
/**
 * Asks the background worker to inject the Innertube chunk (`src/pages/innertube/index.js`) into
 * this tab's MAIN world. The embedded world cannot reach `chrome.runtime` itself, so the request
 * rides the same window-message relay as `pauseBackgroundPlayers`: the content script forwards
 * `request_action` for this type and the background injects at most once per document.
 *
 * Deliberately not a `ContentToBackgroundSendOnlyMessageMappings` entry — that union lives in
 * `src/types`; extending it is a wider change, so the relay and the background compare against
 * this constant instead.
 */
export const INNERTUBE_LOAD_TYPE = "innertube_load";
/** The window message `sendInnertubeLoadMessage` posts; pinned by `src/utils/messaging/index.test.ts`. */
export type InnertubeLoadMessage = ActionMessage<typeof INNERTUBE_LOAD_TYPE>;
/**
 * Sends a message from the extension
 * @param type - The type of the message to send.
 * @param action - The action of the message
 * @param data - The message data.
 * @returns A promise that resolves to the response data.
 */
export function sendExtensionMessage<T extends keyof MessageMappings, D>(
	type: T,
	action: MessageMappings[keyof MessageMappings]["response"]["action"],
	data?: D,
	requestId?: string
): Promise<void> {
	const message = {
		action,
		data,
		origin: MESSAGE_ORIGIN,
		requestId,
		sequence: ++messageSequence,
		source: "extension",
		type
	};
	return new Promise((resolve) => {
		window.postMessage(message, "*");
		resolve();
	});
}
/**
 * Sends an extension send-only message.
 * @param type - The type of the message to send.
 * @param data - The message data.
 */
export function sendExtensionOnlyMessage<T extends keyof ExtensionSendOnlyMessageMappings>(
	type: T,
	data: ExtensionSendOnlyMessageMappings[T]["data"]
) {
	const message: SendDataMessage<"send_data", "extension", T, typeof data> = {
		action: "send_data",
		data,
		origin: MESSAGE_ORIGIN,
		sequence: ++messageSequence,
		source: "extension",
		type
	};
	window.postMessage(message, "*");
}
/** Fire-and-forget: the caller waits on the slot itself, not on a reply (see `src/utils/youtube/index.ts`). */
export function sendInnertubeLoadMessage(): void {
	const message: InnertubeLoadMessage = {
		action: "request_action",
		data: undefined,
		origin: MESSAGE_ORIGIN,
		sequence: ++messageSequence,
		source: "content",
		type: INNERTUBE_LOAD_TYPE
	};
	window.postMessage(message, "*");
}
/**
 * Waits for a specific message of the given type, action, source, and data.
 *
 * **When to use:** Only for infrastructure that needs the full options/state object before the feature
 * registry exists — bootstrap, navigation re-reads, locale changes, and devtools. Feature-internal
 * config access should use `configProvider.getConfigOr(id, defaults)` (synchronous) or the
 * core-slice getters (`getOnScreenDisplayConfig()`), never this function.
 *
 * @param type - The type of the message to wait for.
 * @param action - The action of the message.
 * @param source - The source of the message.
 * @param data - Optional message data.
 * @param options - Optional settings: timeout in ms (default 30s), AbortSignal for cancellation.
 */
export function waitForSpecificMessage<T extends keyof MessageMappings, S extends MessageSource, D>(
	type: T,
	action: MessageMappings[T]["request"]["action"],
	source: S,
	data?: D,
	options?: { signal?: AbortSignal; timeout?: number }
): Promise<MessageMappings[T]["response"]> {
	const { signal, timeout = 30_000 } = options ?? {};
	const requestId = crypto.randomUUID();
	const requestMessage = {
		action,
		data,
		origin: MESSAGE_ORIGIN,
		requestId,
		sequence: ++messageSequence,
		source,
		type
	};
	return new Promise<MessageMappings[T]["response"]>((resolve, reject) => {
		if (signal?.aborted) {
			reject(new Error("Aborted", { cause: signal.reason }));
			return;
		}

		let timer: ReturnType<typeof setTimeout> | undefined;

		const listener = (event: MessageEvent) => {
			if (event.source !== window) return;
			const response = event.data as Messages["response"];
			if (response?.origin !== MESSAGE_ORIGIN) return;
			try {
				const matchesAction = response?.action === "data_response";
				const matchesSource = response?.source === "extension";
				const matchesRequestId = response.requestId === requestId;
				const matchesData =
					!data ||
					(typeof data === "object" &&
						typeof response.data === "object" &&
						data !== null &&
						response.data !== null &&
						Object.entries(data).every(([key, value]) =>
							key in response.data ? response.data[key] === value : false
						));

				/**
				 * Only a response echoing this request's id resolves it. A same-typed response
				 * without the id could come from a page script and must not pre-empt the real one.
				 */
				if (matchesAction && matchesSource && matchesRequestId && matchesData) {
					cleanup();
					resolve(response);
				}
			} catch {
				// Ignore invalid messages
			}
		};

		const cleanup = () => {
			window.removeEventListener("message", listener);
			if (timer !== undefined) clearTimeout(timer);
			signal?.removeEventListener("abort", onAbort);
		};

		const onAbort = () => {
			cleanup();
			reject(new Error("Aborted", { cause: signal!.reason }));
		};

		if (signal) signal.addEventListener("abort", onAbort, { once: true });

		if (timeout !== Infinity) {
			timer = setTimeout(() => {
				cleanup();
				reject(
					new Error(
						`waitForSpecificMessage timed out after ${timeout}ms waiting for "${String(type)}"`
					)
				);
			}, timeout);
		}

		window.addEventListener("message", listener);
		window.postMessage(requestMessage, "*");
	});
}
