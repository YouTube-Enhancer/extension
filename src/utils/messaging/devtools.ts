import type { ZodMiniType } from "zod/v4-mini";

import browser from "webextension-polyfill";

import type {
	DevToolsMessageMappings,
	DevToolsMessages,
	DevToolsMessageType,
	DevToolsRequestDataMessage,
	Nullable
} from "@/src/types";

import { getDefaultConfiguration } from "@/src/utils/config/defaults";
import { DEV_MODE } from "@/src/utils/config/env";
import { getConfigurationImportSchema } from "@/src/utils/config/importSchema";

/** Known configuration keys; window-message storage writes are filtered to this set. */
const allowedConfigKeys = new Set<string>(Object.keys(getDefaultConfiguration()));

let contentBridgeListenerAdded = false;

type pendingRequest = {
	collectionTimer: Nullable<ReturnType<typeof setTimeout>>;
	reject: (reason: unknown) => void;
	resolve: (response: unknown) => void;
	responses: Array<{
		data: unknown;
		requestId: string;
		source: string;
		tabId: number;
		type: string;
	}>;
	startTime: number;
};
const pendingRequests = new Map<string, pendingRequest>();

let messageListenerSetup = false;
let windowMessageListener: Nullable<(event: MessageEvent) => void> = null;
let runtimeMessageListener: Nullable<
	(
		message: DevToolsMessages["request"],
		sender: unknown,
		sendResponse: (response: unknown) => void
	) => boolean
> = null;

// Cleanup interval for pending requests (5 minutes)
const PENDING_REQUEST_CLEANUP_INTERVAL = 5 * 60 * 1000;
let pendingRequestCleanupIntervalId: Nullable<NodeJS.Timeout> = null;

const onInvalidateCallbacks: Array<(keys: string[]) => void> = [];

/** Content-script-safe cache invalidation; lives here so content never imports React Query hooks. */
export async function invalidateDevToolsCache(keys: string[]): Promise<void> {
	await sendDevToolsMessage("devtools_invalidate_cache", { keys });
}

export function onDevToolsCacheInvalidate(callback: (keys: string[]) => void): () => void {
	onInvalidateCallbacks.push(callback);
	return () => {
		const index = onInvalidateCallbacks.indexOf(callback);
		if (index !== -1) onInvalidateCallbacks.splice(index, 1);
	};
}

export async function sendDevToolsMessage<T extends DevToolsMessageType>(
	messageType: T,
	data: DevToolsMessageMappings[T]["request"] extends { data: infer D } ? D : undefined
): Promise<
	DevToolsMessageMappings[T]["response"] & {
		action: "data_response";
		requestId: string;
		source: "extension";
		type: T;
	}
> {
	const requestId = crypto.randomUUID();
	const timestamp = Date.now();

	return new Promise((resolve, reject) => {
		const inspectedTabId = browser.devtools?.inspectedWindow?.tabId;
		const message: DevToolsRequestDataMessage<T, typeof data> = {
			action: "request_data",
			data,
			extensionId: browser.runtime.id,
			requestId,
			source: "devtools",
			tabId: inspectedTabId,
			timestamp,
			type: messageType
		};

		const timeoutId = setTimeout(() => {
			reject(new Error("Timeout waiting for response"));
		}, 3000);

		void browser.runtime
			.sendMessage(undefined, message)
			.then((response: unknown) => {
				// Clear timeout on success
				clearTimeout(timeoutId);

				if (browser.runtime.lastError) {
					reject(new Error(browser.runtime.lastError.message));
					return;
				}
				const typedResponse = response as undefined | { requestId?: string };
				if (typedResponse?.requestId !== requestId) {
					reject(
						new Error(
							`Invalid response for message type ${messageType}: requestId mismatch. Expected ${requestId}, but got ${typedResponse?.requestId}`
						)
					);
					return;
				}

				resolve(
					response as DevToolsMessageMappings[T]["response"] & {
						action: "data_response";
						requestId: string;
						source: "extension";
						type: T;
					}
				);
				return;
			})
			.catch((error) => {
				// Settle the caller's promise: rethrowing here would float into an
				// unhandled rejection and leave the outer promise pending forever.
				clearTimeout(timeoutId);
				reject(error instanceof Error ? error : new Error(String(error)));
			});
	});
}

export function setupContentScriptBridge() {
	if (contentBridgeListenerAdded) return;
	contentBridgeListenerAdded = true;

	setupMessageListener();
	// Start pending request cleanup when content script bridge is set up
	startPendingRequestCleanup();

	// Stop pending request cleanup when page is unloaded (handles tab/window close and navigation away)
	window.addEventListener("beforeunload", stopPendingRequestCleanup);

	runtimeMessageListener = (message: DevToolsMessages["request"], _sender, sendResponse) => {
		if (window.self !== window.top) return false;

		const typedMessage = message;
		if (typedMessage.source !== "devtools") return false;

		const { requestId, type } = typedMessage;
		if (!requestId || !type) return false;
		if (pendingRequests.has(requestId)) return false;

		if (type === "devtools_invalidate_cache") {
			const { data } = typedMessage;
			notifyInvalidation(data.keys);
			void browser.runtime
				.sendMessage(undefined, {
					action: "invalidate_cache",
					data: { keys: data.keys },
					source: "devtools"
				})
				.then(() => {
					return sendResponse({
						action: "data_response",
						data: { ok: true },
						requestId,
						source: "content",
						tabId: 0,
						type
					});
				});
			return true;
		}

		const devToolsMessage = {
			...message,
			extensionId: browser.runtime.id,
			source: "content_script" as const
		};

		window.postMessage(devToolsMessage, "*");

		const resolveFn = (response: unknown) => {
			clearTimeout(timeoutId);
			pendingRequests.delete(requestId);
			sendResponse(response);
		};

		pendingRequests.set(requestId, {
			collectionTimer: null,
			reject: () =>
				sendResponse({
					action: "data_response",
					data: null,
					requestId,
					source: "content",
					tabId: 0,
					type
				}),
			resolve: resolveFn,
			responses: [],
			startTime: Date.now()
		});

		const timeoutId = setTimeout(() => {
			const pending = pendingRequests.get(requestId);
			if (pending) {
				pendingRequests.delete(requestId);
				pending.reject(new Error("Timeout"));
			}
		}, 3000);

		return true;
	};
	chrome.runtime.onMessage.addListener(runtimeMessageListener);
}

/** Undoes `setupContentScriptBridge`; the hot-reload takeover calls it so a replaced content script stops answering. */
export function teardownContentScriptBridge() {
	if (!contentBridgeListenerAdded) return;
	contentBridgeListenerAdded = false;
	messageListenerSetup = false;
	stopPendingRequestCleanup();
	window.removeEventListener("beforeunload", stopPendingRequestCleanup);
	if (windowMessageListener) window.removeEventListener("message", windowMessageListener);
	if (runtimeMessageListener) chrome.runtime.onMessage.removeListener(runtimeMessageListener);
	windowMessageListener = null;
	runtimeMessageListener = null;
}

function notifyInvalidation(keys: string[]): void {
	for (const callback of onInvalidateCallbacks) {
		callback(keys);
	}
}

function resolveResponse(requestId: string): void {
	const pending = pendingRequests.get(requestId);
	if (!pending) return;

	pendingRequests.delete(requestId);

	if (pending.responses.length === 0) {
		pending.reject(new Error("No responses received"));
		return;
	}

	const { responses } = pending;
	const mostRecent = responses.at(-1);
	if (!mostRecent) return;
	pending.resolve({
		action: "data_response",
		data: mostRecent.data,
		requestId,
		source: mostRecent.source,
		tabId: mostRecent.tabId,
		type: mostRecent.type
	});
}

function setupMessageListener() {
	if (messageListenerSetup) return;
	messageListenerSetup = true;

	const {
		runtime: { id: extensionId }
	} = chrome;

	windowMessageListener = (event: MessageEvent) => {
		const rawData = event.data as {
			action?: string;
			data?: unknown;
			extensionId?: string;
			requestId?: string;
			source?: string;
		};
		if (!rawData) return;

		if (rawData.action === "request_storage_update" && rawData.source === "injected") {
			// Test-only entrypoint: compiled out of release builds, where DEV_MODE is
			// statically false; the guard is kept in code so exclusion does not depend
			// on tree-shaking.
			if (!DEV_MODE) return;
			void (async () => {
				try {
					/**
					 * Dev-build-only bridge, still narrowed to known configuration keys: the write
					 * comes from a window message, so whatever arrives is treated as untrusted.
					 * Values are checked against the shared configuration schema below, so a
					 * malformed value for one key is dropped instead of written.
					 */
					const { data } = rawData;
					if (typeof data !== "object" || data === null) return;
					const filtered = Object.fromEntries(
						Object.entries(data as Record<string, unknown>).filter(([key]) =>
							allowedConfigKeys.has(String(key))
						)
					);
					const schemaShape = getConfigurationImportSchema().shape as Record<string, ZodMiniType>;
					const valid: Record<string, unknown> = {};
					const rejectedKeys: string[] = [];
					for (const [entryKey, value] of Object.entries(filtered)) {
						// The augmented Object.entries types keys as `string | number`;
						// object keys are strings at runtime.
						const key = String(entryKey);
						if (schemaShape[key]?.safeParse(value).success) valid[key] = value;
						else rejectedKeys.push(key);
					}
					if (rejectedKeys.length > 0) {
						console.warn(
							"[DevTools ContentScript] Dropped invalid storage-bridge values for keys:",
							rejectedKeys.join(", ")
						);
					}
					if (Object.keys(valid).length > 0) await browser.storage.local.set(valid);
				} catch (error) {
					console.error(
						"[DevTools ContentScript] Failed to persist storage update from injected script:",
						error
					);
				}
			})();
		}

		if (rawData.action !== "data_response") return;
		if (rawData.source !== "injected") return;
		if (rawData.extensionId !== extensionId) return;

		const { requestId } = rawData;
		if (!requestId) return;

		const pending = pendingRequests.get(requestId);
		if (!pending) return;

		const typedData = rawData as {
			data: unknown;
			requestId: string;
			source: string;
			tabId: number;
			type: string;
		};

		const isDuplicate = pending.responses.some(
			(existing) =>
				existing.requestId === typedData.requestId &&
				existing.source === typedData.source &&
				JSON.stringify(existing.data) === JSON.stringify(typedData.data)
		);
		if (isDuplicate) {
			return;
		}

		pending.responses.push({
			data: typedData.data,
			requestId: typedData.requestId,
			source: typedData.source,
			tabId: typedData.tabId,
			type: typedData.type
		});

		clearTimeout(pending.collectionTimer!);
		pending.collectionTimer = setTimeout(() => resolveResponse(requestId), 200);
	};
	window.addEventListener("message", windowMessageListener);
}

// Start periodic cleanup of pending requests
function startPendingRequestCleanup() {
	if (pendingRequestCleanupIntervalId !== null) return;

	pendingRequestCleanupIntervalId = setInterval(() => {
		const now = Date.now();
		const fiveMinutesAgo = now - 5 * 60 * 1000; // 5 minutes in milliseconds

		for (const [requestId, pending] of pendingRequests.entries()) {
			// Remove requests that are older than 5 minutes
			if (pending.startTime < fiveMinutesAgo) pendingRequests.delete(requestId);
		}
	}, PENDING_REQUEST_CLEANUP_INTERVAL);
}

// Stop periodic cleanup of pending requests
function stopPendingRequestCleanup() {
	if (pendingRequestCleanupIntervalId !== null) {
		clearInterval(pendingRequestCleanupIntervalId);
		pendingRequestCleanupIntervalId = null;
	}
}
