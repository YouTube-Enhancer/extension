import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
	type SettingActionContext,
	settingActionHandlers
} from "@/src/components/Settings/settingActions";

const mocks = vi.hoisted(() => ({
	confirmDialog: vi.fn(() => true),
	storageRemove: vi.fn((_keys?: unknown) => Promise.resolve(undefined))
}));

vi.mock("webextension-polyfill", () => ({
	default: {
		storage: {
			local: { remove: mocks.storageRemove }
		}
	}
}));

/**
 * Resolves any selector chain (`tr.pages.options...`) to a fresh stub, so the `t()` selectors the
 * handlers run do not need a real i18n instance just to prove they reach storage.
 */
const selectorStub = (): Record<PropertyKey, unknown> => {
	const target: Record<PropertyKey, unknown> = {};
	return new Proxy(target, {
		get: (receiver, property) =>
			property in receiver ? receiver[property] : (receiver[property] = selectorStub())
	});
};

const createContext = (confirmed: boolean): SettingActionContext => {
	mocks.confirmDialog.mockReturnValue(confirmed);
	return {
		addNotification: vi.fn(),
		t: ((selector: (translations: Record<PropertyKey, unknown>) => unknown) =>
			selector(selectorStub())) as unknown as SettingActionContext["t"]
	};
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.stubGlobal("window", { confirm: mocks.confirmDialog });
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("settingActionHandlers", () => {
	test("wipes only the video history state key once the user confirms", async () => {
		const context = createContext(true);

		await settingActionHandlers.clearVideoHistory(context);

		expect(mocks.storageRemove).toHaveBeenCalledTimes(1);
		expect(mocks.storageRemove).toHaveBeenCalledWith("state:videoHistory");
		expect(context.addNotification).toHaveBeenCalledWith("success", expect.any(Function));
	});

	test("leaves storage untouched when the confirm dialog is declined", async () => {
		const context = createContext(false);

		await settingActionHandlers.clearVideoHistory(context);

		expect(mocks.storageRemove).not.toHaveBeenCalled();
		expect(context.addNotification).not.toHaveBeenCalled();
	});
});
