import { describe, expect, test } from "vitest";

import { validateFeatureMetadata } from "@/src/features/_registry/featureMetadataValidation";
import { metadata as playerQuality } from "@/src/features/playerQuality/index.metadata";

// Real metadata as the fixture base (valid defaults/schema), with settings swapped per case.
function withSettings(settings: unknown[]): typeof playerQuality {
	return { ...playerQuality, settings } as typeof playerQuality;
}

const baseNode = {
	component: "checkbox",
	id: "playerQuality.preferPremium",
	label: () => "",
	title: () => ""
};
const disabledWhen = [{ equals: false, setting: "playerQuality.enabled" }];
const parentSetting = { type: "singular", value: () => "" };
const disabledReason = () => "";

describe("featureMetadataValidation disabled-reason rules", () => {
	test("accepts a setting with no disabledWhen and no gate metadata", () => {
		expect(() => validateFeatureMetadata(withSettings([baseNode]))).not.toThrow();
	});

	test("rejects disabledWhen with no disabledReason or parentSetting", () => {
		expect(() => validateFeatureMetadata(withSettings([{ ...baseNode, disabledWhen }]))).toThrow(
			/disabledWhen but no disabledReason or parentSetting/
		);
	});

	test("accepts disabledWhen with a parentSetting gate", () => {
		expect(() =>
			validateFeatureMetadata(withSettings([{ ...baseNode, disabledWhen, parentSetting }]))
		).not.toThrow();
	});

	test("accepts disabledWhen with a disabledReason", () => {
		expect(() =>
			validateFeatureMetadata(withSettings([{ ...baseNode, disabledReason, disabledWhen }]))
		).not.toThrow();
	});

	test("rejects parentSetting without disabledWhen", () => {
		expect(() => validateFeatureMetadata(withSettings([{ ...baseNode, parentSetting }]))).toThrow(
			/parentSetting but no disabledWhen/
		);
	});

	test("rejects disabledReason without disabledWhen", () => {
		expect(() => validateFeatureMetadata(withSettings([{ ...baseNode, disabledReason }]))).toThrow(
			/disabledReason but no disabledWhen/
		);
	});
});
