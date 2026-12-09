import { beforeEach, describe, expect, test, vi } from "vitest";

import { getDefaultConfiguration } from "@/src/utils/config/defaults";

const storageLocal = vi.hoisted(() => {
	let data: Record<string, unknown> = {};
	return {
		get: vi.fn(() => Promise.resolve(structuredClone(data))),
		reset(next: Record<string, unknown>) {
			data = structuredClone(next);
		},
		set: vi.fn((items: Record<string, unknown>) => {
			data = { ...data, ...structuredClone(items) };
			return Promise.resolve();
		})
	};
});

vi.mock("webextension-polyfill", () => ({ storage: { local: storageLocal } }));

const { setDefaultValues } = await import("@/src/defaults");

const defaults = getDefaultConfiguration() as unknown as Record<string, unknown>;

describe("setDefaultValues", () => {
	beforeEach(() => {
		storageLocal.reset(defaults);
		storageLocal.get.mockClear();
		storageLocal.set.mockClear();
	});

	test("writes nothing when every setting is already stored", async () => {
		const result = await setDefaultValues();

		expect(storageLocal.set).not.toHaveBeenCalled();
		expect(result).toEqual(defaults);
	});

	test("writes only a missing setting", async () => {
		const { volumeBoost: _volumeBoost, ...stored } = defaults;
		storageLocal.reset(stored);

		await setDefaultValues();

		expect(storageLocal.set).toHaveBeenCalledTimes(1);
		expect(storageLocal.set).toHaveBeenCalledWith({ volumeBoost: defaults.volumeBoost });
	});

	test("writes only a setting that gained a nested default", async () => {
		const { hideTime: _hideTime, ...onScreenDisplay } = defaults.onScreenDisplay as Record<
			string,
			unknown
		>;
		storageLocal.reset({
			...defaults,
			onScreenDisplay: { ...onScreenDisplay, opacity: 42 }
		});

		await setDefaultValues();

		expect(storageLocal.set).toHaveBeenCalledTimes(1);
		expect(storageLocal.set).toHaveBeenCalledWith({
			onScreenDisplay: {
				...(defaults.onScreenDisplay as Record<string, unknown>),
				opacity: 42
			}
		});
	});
});
