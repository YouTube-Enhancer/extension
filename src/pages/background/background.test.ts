import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import "@/src/pages/background/index";

import { version } from "../../../package.json";

type ExternalListener = (
	message: unknown,
	sender: { url?: string },
	sendResponse: (response: { ok: boolean }) => void
) => boolean;
type InstalledListener = (details: { previousVersion?: string; reason: string }) => void;

const mocks = vi.hoisted(() => {
	const listeners: { external?: ExternalListener; installed?: InstalledListener } = {};
	const openOptionsPage = vi.fn(() => Promise.resolve(undefined));
	const tabsCreate = vi.fn((_createProperties: { url?: string }) => Promise.resolve({ id: 1 }));
	const tabsQuery = vi.fn(() => Promise.resolve([] as unknown[]));
	const setUninstallURL = vi.fn((_url: string) => Promise.resolve(undefined));
	const storageLocalGet = vi.fn((_keys?: unknown) =>
		Promise.resolve({} as Record<string, unknown>)
	);
	const storageLocalSet = vi.fn((_items: Record<string, unknown>) => Promise.resolve(undefined));
	const storageLocalRemove = vi.fn((_keys: unknown) => Promise.resolve(undefined));
	const chromeMock = {
		runtime: {
			getURL: (path: string) => path,
			lastError: undefined,
			onInstalled: {
				addListener: (listener: InstalledListener) => {
					listeners.installed = listener;
				}
			},
			onMessage: { addListener: vi.fn() },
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
		listeners,
		openOptionsPage,
		setDefaultValues: vi.fn(),
		setUninstallURL,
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
		await invokeInstalled({ previousVersion: "1.37.0", reason: "update" });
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
