import { describe, expect, test } from "vitest";
import { z } from "zod/v4-mini";

import { metadata } from "@/src/features/scrollWheelSpeedButtonControl/index.metadata";

// The registry's own validation surface (featureMetadataValidation): the schema is the config
// boundary, since imports and devtools write configs the settings UI never sees.
const configSchema = z.object(metadata.schemaInput);

describe("scrollWheelSpeedButtonControl config schema", () => {
	test("accepts an in-range step", () => {
		expect(configSchema.safeParse({ enabled: false, step: 0.25 }).success).toBe(true);
	});
	test("rejects zero and negative steps", () => {
		expect(configSchema.safeParse({ enabled: false, step: 0 }).success).toBe(false);
		expect(configSchema.safeParse({ enabled: false, step: -1 }).success).toBe(false);
	});
	test("rejects a step above the max", () => {
		expect(configSchema.safeParse({ enabled: false, step: 1.05 }).success).toBe(false);
	});
	test("the field default stays valid", () => {
		expect(configSchema.safeParse(metadata.defaults).success).toBe(true);
	});
});
