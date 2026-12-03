import { describe, expect, test } from "vitest";

import {
	isValidFeatureUpdate,
	isValidStateReset
} from "@/src/_setup/embedded/featureUpdateValidation";
import {
	featureLightDefaults,
	featureLightFeatureIds
} from "@/src/features/_registry/generatedFeatureLightManifest";

/** customFontFamily's config is two flat fields, which keeps the shape failures readable. */
const validConfig = { enabled: false, fontFamily: "Arial, sans-serif" };

describe("isValidFeatureUpdate", () => {
	test("accepts a registered id with a schema-valid config", () => {
		expect(isValidFeatureUpdate("customFontFamily", validConfig)).toBe(true);
	});

	test("accepts unknown extra keys — zod objects strip them instead of failing", () => {
		expect(isValidFeatureUpdate("customFontFamily", { ...validConfig, bogus: 1 })).toBe(true);
	});

	test("rejects a schema-invalid config for a registered id", () => {
		// Wrong type on a known field.
		expect(isValidFeatureUpdate("customFontFamily", { enabled: false, fontFamily: 123 })).toBe(
			false
		);
		expect(
			isValidFeatureUpdate("customFontFamily", { enabled: "false", fontFamily: "Arial" })
		).toBe(false);
		// A required field the sender left out.
		expect(isValidFeatureUpdate("customFontFamily", { enabled: false })).toBe(false);
	});

	test("rejects an unknown id", () => {
		expect(isValidFeatureUpdate("notARegisteredFeature", validConfig)).toBe(false);
		expect(isValidFeatureUpdate("", validConfig)).toBe(false);
	});

	test("rejects a non-string id", () => {
		expect(isValidFeatureUpdate(undefined, validConfig)).toBe(false);
		expect(isValidFeatureUpdate(null, validConfig)).toBe(false);
		expect(isValidFeatureUpdate(42, validConfig)).toBe(false);
		expect(isValidFeatureUpdate({}, validConfig)).toBe(false);
	});

	test("accepts every shipped feature default — the honest sender's payload", () => {
		// The content script forwards `getDefaultConfiguration()[id]` as featureUpdate.config, so a
		// default that fails here would mean the boundary rejects honest traffic.
		for (const id of featureLightFeatureIds) {
			expect(
				isValidFeatureUpdate(id, featureLightDefaults[id]),
				`default config for "${id}" must pass its own schema`
			).toBe(true);
		}
	});
});

describe("isValidStateReset", () => {
	test("accepts an array of registered stateful ids", () => {
		expect(isValidStateReset(["playerSpeed", "rememberVolume"])).toBe(true);
		expect(isValidStateReset(["videoHistory"])).toBe(true);
	});

	test("rejects a mix of valid and unknown ids", () => {
		expect(isValidStateReset(["playerSpeed", "notARegisteredFeature"])).toBe(false);
		expect(isValidStateReset(["customCSS"])).toBe(false);
	});

	test("rejects non-array input", () => {
		expect(isValidStateReset("playerSpeed")).toBe(false);
		expect(isValidStateReset(null)).toBe(false);
		expect(isValidStateReset(undefined)).toBe(false);
		expect(isValidStateReset({ ids: ["playerSpeed"] })).toBe(false);
	});

	test("accepts an empty list — it resets nothing", () => {
		expect(isValidStateReset([])).toBe(true);
	});
});
