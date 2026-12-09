import { storage } from "webextension-polyfill";

import type { configuration } from "@/src/types";

import { getDefaultConfiguration } from "@/src/utils/config/defaults";
import { deepMerge } from "@/src/utils/config/utils";
import { deepEqual } from "@/src/utils/deepEqual";

const defaultConfiguration = getDefaultConfiguration();
/**
 * Sets default values for all settings in chrome storage and local storage.
 * If a setting doesn't exist in either chrome storage or local storage, it will be set to its default value.
 * If a setting exists in both chrome storage and local storage, its value in chrome storage will be used.
 * If a setting exists only in local storage, its value will be used.
 * If a setting exists only in chrome storage, its value will be used and also written to local storage.
 * Only the settings whose merged value differs from what is stored are written, in a single write:
 * writing every key would overwrite anything stored between the read and the write, and fire
 * storage.onChanged for every setting in every tab.
 * @returns A Promise that resolves with an object containing all the settings with their default values set.
 */
export async function setDefaultValues(): Promise<configuration> {
	const chromeStored = await storage.local.get();
	const finalSettings = {} as configuration;
	const chromeUpdates: Partial<configuration> = {};
	for (const option of Object.keys(defaultConfiguration)) {
		const { [option]: defaultValue } = defaultConfiguration;
		const chromeValue = chromeStored?.[option as string];
		let storedValue: unknown = null;
		// Get existing value
		if (chromeValue !== undefined) {
			storedValue = chromeValue;
		}
		// Missing everywhere → use defaults
		if (storedValue === null || storedValue === undefined) {
			storedValue = defaultValue;
		}
		// Deep merge objects
		if (
			typeof storedValue === "object" &&
			storedValue !== null &&
			typeof defaultValue === "object" &&
			defaultValue !== null
		) {
			storedValue = deepMerge(defaultValue, storedValue as Record<string, unknown>);
		}
		if (!deepEqual(storedValue, chromeValue)) {
			setPartialSetting(chromeUpdates, option, storedValue as configuration[typeof option]);
		}
		setSetting(finalSettings, option, storedValue as configuration[typeof option]);
	}
	// Single storage writes instead of N writes
	if (Object.keys(chromeUpdates).length) {
		await storage.local.set(chromeUpdates);
	}
	return finalSettings;
}

function setPartialSetting<K extends keyof configuration>(
	obj: Partial<configuration>,
	key: K,
	value: configuration[K]
) {
	obj[key] = value;
}
function setSetting<K extends keyof configuration>(
	obj: configuration,
	key: K,
	value: configuration[K]
) {
	obj[key] = value;
}

/**
 * The write this module starts when it loads, in every extension page and in the background. It
 * reads storage and writes back the settings that are missing or lack a newer default, so a writer
 * that must not be overwritten by it (such as the managed settings) awaits this first.
 */
export const initialDefaultsWritten: Promise<void> = setDefaultValues().then(
	() => undefined,
	(err: unknown) => console.error("[defaults] Failed to set default values:", err)
);
