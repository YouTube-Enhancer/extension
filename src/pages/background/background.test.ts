import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import "@/src/pages/background/index";

import { version } from "../../../package.json";

type ExternalListener = (
	message: unknown,
	sender: { url?: string },
	sendResponse: (response: { ok: boolean }) => void
) => boolean;
type InstalledListener = (details: { previousVersion?: string; reason: string }) => void;
type InternalListener = (
	message: { code?: unknown; data?: unknown; type?: unknown },
	sender: { tab?: { id: number; url?: string }; url?: string },
	sendResponse: (response: { downloadId?: number; ok: boolean }) => void
) => boolean;

const mocks = vi.hoisted(() => {
	const listeners: {
		external?: ExternalListener;
		installed?: InstalledListener;
		internal?: InternalListener;
	} = {};
	const openOptionsPage = vi.fn(() => Promise.resolve(undefined));
	const tabsCreate = vi.fn((_createProperties: { url?: string }) => Promise.resolve({ id: 1 }));
	const tabsQuery = vi.fn(() => Promise.resolve([] as unknown[]));
	const setUninstallURL = vi.fn((_url: string) => Promise.resolve(undefined));
	const storageLocalGet = vi.fn((_keys?: unknown) =>
		Promise.resolve({} as Record<string, unknown>)
	);
	const storageLocalSet = vi.fn((_items: Record<string, unknown>) => Promise.resolve(undefined));
	const storageLocalRemove = vi.fn((_keys: unknown) => Promise.resolve(undefined));
	const downloadsDownload = vi.fn((_options: unknown, callback?: (downloadId?: number) => void) => {
		callback?.(42);
		return Promise.resolve(42);
	});
	const chromeMock = {
		downloads: { download: downloadsDownload },
		runtime: {
			getURL: (path: string) => path,
			lastError: undefined,
			onInstalled: {
				addListener: (listener: InstalledListener) => {
					listeners.installed = listener;
				}
			},
			onMessage: {
				addListener: (listener: InternalListener) => {
					listeners.internal = listener;
				}
			},
			onMessageExternal: {
				addListener: (listener: ExternalListener) => {
					listeners.external = listener;
				}
			},
			onStartup: { addListener: vi.fn() },
			openOptionsPage,
			setUninstallURL
		},
		scripting: {
			executeScript: vi.fn(() => Promise.resolve([])),
			insertCSS: vi.fn(() => Promise.resolve(undefined))
		},
		storage: {
			local: { get: storageLocalGet, remove: storageLocalRemove, set: storageLocalSet },
			session: {
				get: vi.fn(() => Promise.resolve({})),
				set: vi.fn(() => Promise.resolve(undefined))
			}
		},
		tabs: {
			create: tabsCreate,
			onRemoved: { addListener: vi.fn() },
			onUpdated: { addListener: vi.fn() },
			query: tabsQuery,
			reload: vi.fn(() => Promise.resolve(undefined)),
			sendMessage: vi.fn(() => Promise.resolve(undefined))
		}
	};
	(globalThis as { chrome: unknown }).chrome = chromeMock;
	return {
		applyManagedSettings: vi.fn(() => Promise.resolve([] as string[])),
		chromeRuntime: chromeMock.runtime,
		downloadsDownload,
		listeners,
		openOptionsPage,
		setDefaultValues: vi.fn(),
		setUninstallURL,
		storageLocalGet,
		storageLocalSet,
		tabsCreate,
		tabsQuery,
		updateStoredSettings: vi.fn(() => Promise.resolve(undefined))
	};
});

vi.mock("@/src/defaults", () => ({
	initialDefaultsWritten: Promise.resolve(),
	setDefaultValues: mocks.setDefaultValues
}));

vi.mock("@/src/utils/config/managed", () => ({
	applyManagedSettings: mocks.applyManagedSettings
}));

vi.mock("@/src/utils/config/storage", () => ({
	updateStoredSettings: mocks.updateStoredSettings
}));

vi.mock("@/src/utils/dev/hotReloadClient", () => ({
	reinjectContentScriptsAfterReload: vi.fn(() => Promise.resolve(undefined)),
	startHotReloadClient: vi.fn()
}));

vi.mock("@/src/utils/messaging", () => ({ INNERTUBE_LOAD_TYPE: "innertube_load" }));

/** The uninstall URL is registered at import (worker start), before any test clears the mock. */
const {
	setUninstallURL: {
		mock: { calls: uninstallCallsAtStart }
	}
} = mocks;
const [uninstallCallAtStart] = uninstallCallsAtStart;
const [uninstallUrlAtStart] = uninstallCallAtStart ?? [];
const { length: uninstallCallCountAtStart } = uninstallCallsAtStart;

const CHROME_UA =
	"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const EDGE_UA = `${CHROME_UA} Edg/126.0.0.0`;
const FIREFOX_UA =
	"Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:126.0) Gecko/20100101 Firefox/126.0";

const flush = async (): Promise<void> => {
	for (let index = 0; index < 5; index++) {
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 0);
		});
	}
};

const invokeInstalled = async (details: {
	previousVersion?: string;
	reason: string;
}): Promise<void> => {
	mocks.listeners.installed?.(details);
	await flush();
};

const createdUrls = (): unknown[] => mocks.tabsCreate.mock.calls.map((call) => call[0].url);

const invokeExternal = async (
	message: unknown,
	sender: { url?: string }
): Promise<{ response: undefined | { ok: boolean }; result: boolean | undefined }> => {
	const sendResponse = vi.fn((_response: { ok: boolean }) => undefined);
	const result = mocks.listeners.external?.(message, sender, sendResponse);
	await flush();
	const [response] = sendResponse.mock.calls[0] ?? [];
	return { response, result };
};

const validApplyMessage = (code: string): unknown => ({
	code,
	type: "yt-enhancer:apply-custom-css",
	version: 1
});

const invokeInternal = async (
	message: { code?: unknown; data?: unknown; type?: unknown },
	sender: { tab?: { id: number; url?: string }; url?: string }
): Promise<{
	response: undefined | { downloadId?: number; ok: boolean };
	result: boolean | undefined;
}> => {
	const sendResponse = vi.fn((_response: { downloadId?: number; ok: boolean }) => undefined);
	const result = mocks.listeners.internal?.(message, sender, sendResponse);
	await flush();
	const [response] = sendResponse.mock.calls[0] ?? [];
	return { response, result };
};

const validBridgeMessage = (code: string): { code: string; type: string } => ({
	code,
	type: "yt-enhancer:website-bridge-apply-css"
});

beforeEach(() => {
	vi.clearAllMocks();
	mocks.setDefaultValues.mockResolvedValue({ openSettingsOnMajorOrMinorVersionChange: true });
	mocks.tabsCreate.mockResolvedValue({ id: 1 });
	mocks.tabsQuery.mockResolvedValue([]);
	mocks.openOptionsPage.mockResolvedValue(undefined);
	mocks.storageLocalSet.mockResolvedValue(undefined);
	mocks.chromeRuntime.openOptionsPage = mocks.openOptionsPage;
	vi.stubGlobal("navigator", { userAgent: CHROME_UA });
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("background uninstall URL", () => {
	test("registers the goodbye URL with the current version once at worker start", () => {
		expect(uninstallCallCountAtStart).toBe(1);
		expect(uninstallUrlAtStart).toBe(`https://yt-enhancer.dev/goodbye?v=${version}&browser=chrome`);
	});

	test("registers the goodbye URL with the browser id when the worker user agent identifies one", async () => {
		vi.stubGlobal("navigator", { userAgent: FIREFOX_UA });
		vi.resetModules();
		await import("@/src/pages/background/index");
		expect(mocks.setUninstallURL).toHaveBeenCalledWith(
			`https://yt-enhancer.dev/goodbye?v=${version}&browser=firefox`
		);
	});
});

describe("background onInstalled welcome tab", () => {
	test("install with the policy on opens the options tab first and the welcome tab second", async () => {
		await invokeInstalled({ reason: "install" });
		expect(createdUrls()).toEqual([
			"/src/pages/options/index.html",
			`https://yt-enhancer.dev/welcome?v=${version}&browser=chrome`
		]);
	});

	test("install with the policy off opens neither tab", async () => {
		mocks.setDefaultValues.mockResolvedValue({ openSettingsOnMajorOrMinorVersionChange: false });
		await invokeInstalled({ reason: "install" });
		expect(mocks.tabsCreate).not.toHaveBeenCalled();
	});

	test.each([
		["edge", EDGE_UA],
		["firefox", FIREFOX_UA]
	])("install identifies an %s user agent", async (browserId, userAgent) => {
		vi.stubGlobal("navigator", { userAgent });
		await invokeInstalled({ reason: "install" });
		expect(createdUrls()).toContain(
			`https://yt-enhancer.dev/welcome?v=${version}&browser=${browserId}`
		);
	});

	test("install with an empty user agent omits the browser parameter", async () => {
		vi.stubGlobal("navigator", { userAgent: "" });
		await invokeInstalled({ reason: "install" });
		expect(createdUrls()).toContain(`https://yt-enhancer.dev/welcome?v=${version}`);
	});

	test("a patch update opens no tab", async () => {
		// Same major.minor as the current package version, patch 0: a patch update at any version.
		const previousVersion = `${version.split(".").slice(0, 2).join(".")}.0`;
		await invokeInstalled({ previousVersion, reason: "update" });
		expect(mocks.tabsCreate).not.toHaveBeenCalled();
	});

	test("a major update opens the options tab but never the welcome tab", async () => {
		await invokeInstalled({ previousVersion: "0.37.1", reason: "update" });
		expect(createdUrls()).toEqual(["/src/pages/options/index.html"]);
	});

	test("a minor update opens the options tab but never the welcome tab", async () => {
		await invokeInstalled({ previousVersion: "1.36.1", reason: "update" });
		expect(createdUrls()).toEqual(["/src/pages/options/index.html"]);
	});
});

describe("background onMessageExternal CSS apply", () => {
	test("a valid message from the website stores the pending snippet and opens the options page", async () => {
		const { response, result } = await invokeExternal(validApplyMessage("body { color: red; }"), {
			url: "https://yt-enhancer.dev/css-snippets"
		});
		expect(result).toBe(true);
		expect(response).toEqual({ ok: true });
		expect(mocks.storageLocalSet).toHaveBeenCalledTimes(1);
		const [storedItems] = mocks.storageLocalSet.mock.calls[0] ?? [];
		const { pendingCustomCssApply } = storedItems ?? {};
		const pending = pendingCustomCssApply as undefined | { code?: unknown; ts?: unknown };
		expect(pending?.code).toBe("body { color: red; }");
		expect(typeof pending?.ts).toBe("number");
		// Full options tab, not Chrome's narrow embedded `chrome://extensions/?options=` modal.
		expect(mocks.openOptionsPage).not.toHaveBeenCalled();
		expect(createdUrls()).toEqual(["/src/pages/options/index.html"]);
	});

	test("a valid message from a localhost origin is rejected (production origin only)", async () => {
		const { response } = await invokeExternal(validApplyMessage("body{}"), {
			url: "http://localhost:3001/css-snippets"
		});
		expect(response).toEqual({ ok: false });
		expect(mocks.storageLocalSet).not.toHaveBeenCalled();
		expect(mocks.openOptionsPage).not.toHaveBeenCalled();
	});

	test("a message from another origin is rejected without side effects", async () => {
		const { response } = await invokeExternal(validApplyMessage("body{}"), {
			url: "https://evil.example/css-snippets"
		});
		expect(response).toEqual({ ok: false });
		expect(mocks.storageLocalSet).not.toHaveBeenCalled();
		expect(mocks.openOptionsPage).not.toHaveBeenCalled();
		expect(mocks.tabsCreate).not.toHaveBeenCalled();
	});

	test("a message without a sender URL is rejected", async () => {
		const { response } = await invokeExternal(validApplyMessage("body{}"), {});
		expect(response).toEqual({ ok: false });
		expect(mocks.storageLocalSet).not.toHaveBeenCalled();
	});

	test.each([
		["a wrong type", { code: "body{}", type: "yt-enhancer:other", version: 1 }],
		["a wrong version", { code: "body{}", type: "yt-enhancer:apply-custom-css", version: 2 }],
		["an empty code", validApplyMessage("")],
		["an oversize code", validApplyMessage("a".repeat(100001))],
		["a non-string code", { code: 42, type: "yt-enhancer:apply-custom-css", version: 1 }],
		["a non-object message", "body{}"]
	])("rejects %s without side effects", async (_label, message) => {
		const { response } = await invokeExternal(message, {
			url: "https://yt-enhancer.dev/css-snippets"
		});
		expect(response).toEqual({ ok: false });
		expect(mocks.storageLocalSet).not.toHaveBeenCalled();
		expect(mocks.openOptionsPage).not.toHaveBeenCalled();
		expect(mocks.tabsCreate).not.toHaveBeenCalled();
	});

	test("a storage failure responds ok:false and does not open the options page", async () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		mocks.storageLocalSet.mockRejectedValueOnce(new Error("storage unavailable"));
		const { response } = await invokeExternal(validApplyMessage("body{}"), {
			url: "https://yt-enhancer.dev/css-snippets"
		});
		expect(response).toEqual({ ok: false });
		expect(mocks.openOptionsPage).not.toHaveBeenCalled();
		expect(mocks.tabsCreate).not.toHaveBeenCalled();
	});
});

describe("background website-bridge CSS apply", () => {
	test("a bridge message from a website tab stores the pending snippet and opens the options page", async () => {
		const { response, result } = await invokeInternal(validBridgeMessage("body { color: blue; }"), {
			tab: { id: 7, url: "https://yt-enhancer.dev/css-snippets" },
			url: "https://yt-enhancer.dev/css-snippets"
		});
		expect(result).toBe(true);
		expect(response).toEqual({ ok: true });
		const [storedItems] = mocks.storageLocalSet.mock.calls[0] ?? [];
		const pending = (storedItems ?? {}) as { pendingCustomCssApply?: { code?: unknown } };
		expect(pending.pendingCustomCssApply?.code).toBe("body { color: blue; }");
		expect(mocks.openOptionsPage).not.toHaveBeenCalled();
		expect(createdUrls()).toEqual(["/src/pages/options/index.html"]);
	});

	test("a bridge message from another origin is rejected without side effects", async () => {
		const { response } = await invokeInternal(validBridgeMessage("body{}"), {
			tab: { id: 7, url: "https://evil.example/css-snippets" },
			url: "https://evil.example/css-snippets"
		});
		expect(response).toEqual({ ok: false });
		expect(mocks.storageLocalSet).not.toHaveBeenCalled();
		expect(mocks.openOptionsPage).not.toHaveBeenCalled();
	});

	test("a bridge message without a sender tab is rejected without side effects", async () => {
		const { response } = await invokeInternal(validBridgeMessage("body{}"), {
			url: "https://yt-enhancer.dev/css-snippets"
		});
		expect(response).toEqual({ ok: false });
		expect(mocks.storageLocalSet).not.toHaveBeenCalled();
		expect(mocks.openOptionsPage).not.toHaveBeenCalled();
	});
});

describe("background downloadScreenshot", () => {
	const youtubeSender = {
		tab: { id: 7, url: "https://www.youtube.com/watch?v=abc" },
		url: "https://www.youtube.com/watch?v=abc"
	};
	const validScreenshotMessage = (
		data: { dataUrl?: string; filename?: string } = {}
	): { data: { dataUrl: string; filename: string }; type: string } => ({
		data: {
			dataUrl: "data:image/png;base64,iVBORw0KGgo=",
			filename: "Screenshot-abc.png",
			...data
		},
		type: "downloadScreenshot"
	});
	const storeScreenshotConfig = (saveDir: unknown, enabled: unknown = true): void => {
		mocks.storageLocalGet.mockResolvedValue({
			screenshotButton: { button: { enabled }, saveDir }
		});
		mocks.downloadsDownload.mockImplementation(
			(_options: unknown, callback?: (downloadId?: number) => void) => {
				callback?.(42);
				return Promise.resolve(42);
			}
		);
	};

	test("downloads into the stored subfolder under Downloads", async () => {
		storeScreenshotConfig("Pictures/Screenshots");
		const { response, result } = await invokeInternal(validScreenshotMessage(), youtubeSender);
		expect(result).toBe(true);
		expect(response).toEqual({ downloadId: 42, ok: true });
		const [options] = mocks.downloadsDownload.mock.calls[0] ?? [];
		expect(options).toMatchObject({
			filename: "Pictures/Screenshots/Screenshot-abc.png",
			saveAs: false,
			url: "data:image/png;base64,iVBORw0KGgo="
		});
	});

	test("trims the stored subfolder before building the path", async () => {
		storeScreenshotConfig(" Pictures / Screenshots ");
		const { response } = await invokeInternal(validScreenshotMessage(), youtubeSender);
		expect(response).toEqual({ downloadId: 42, ok: true });
		const [options] = mocks.downloadsDownload.mock.calls[0] ?? [];
		expect(options).toMatchObject({ filename: "Pictures/Screenshots/Screenshot-abc.png" });
	});

	test.each([
		["a disabled feature", false, "Shots"],
		["an empty subfolder", true, ""],
		["a traversal subfolder", true, "../evil"],
		["an absolute subfolder", true, "/evil"],
		["a non-string subfolder", true, 42]
	])("rejects %s without downloading", async (_label, enabled, saveDir) => {
		storeScreenshotConfig(saveDir, enabled);
		const { response } = await invokeInternal(validScreenshotMessage(), youtubeSender);
		expect(response).toEqual({ ok: false });
		expect(mocks.downloadsDownload).not.toHaveBeenCalled();
	});

	test("rejects a sender tab outside YouTube", async () => {
		storeScreenshotConfig("Shots");
		const { response } = await invokeInternal(validScreenshotMessage(), {
			tab: { id: 7, url: "https://evil.example/watch" },
			url: "https://evil.example/watch"
		});
		expect(response).toEqual({ ok: false });
		expect(mocks.downloadsDownload).not.toHaveBeenCalled();
	});

	test.each([
		["a path in the file name", { filename: "../evil.png" }],
		["a backslash in the file name", { filename: "a\\evil.png" }],
		["a non-image data URL", { dataUrl: "data:text/html;base64,PHNjcmlwdD4=" }],
		["a non-data URL", { dataUrl: "https://evil.example/x.png" }]
	])("rejects %s without downloading", async (_label, data) => {
		storeScreenshotConfig("Shots");
		const { response } = await invokeInternal(validScreenshotMessage(data), youtubeSender);
		expect(response).toEqual({ ok: false });
		expect(mocks.downloadsDownload).not.toHaveBeenCalled();
	});
});
