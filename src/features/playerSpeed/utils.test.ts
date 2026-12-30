import { describe, expect, test } from "vitest";

import {
	isActiveKindSpeed,
	resolveEffectiveSpeed,
	resolveKindSpeed
} from "@/src/features/playerSpeed/utils";

describe("resolveEffectiveSpeed", () => {
	const channelSpeeds = "UCtestchannel:1.5";
	const kinds = { musicSpeed: 1, shortsSpeed: 0.5 };

	test("falls back to the global speed when nothing matches", () => {
		expect(resolveEffectiveSpeed(2, "", null)).toBe(2);
		expect(resolveEffectiveSpeed(2, channelSpeeds, "UCanotherchannel", kinds, {})).toBe(2);
	});

	test("a per-channel entry wins over a kind override and the global speed", () => {
		expect(resolveEffectiveSpeed(2, channelSpeeds, "UCtestchannel", kinds, { isMusic: true })).toBe(
			1.5
		);
	});

	test("a music override expresses 1x against a 2x default", () => {
		expect(resolveEffectiveSpeed(2, "", null, kinds, { isMusic: true })).toBe(1);
	});

	test("non-music videos keep the global speed", () => {
		expect(resolveEffectiveSpeed(2, "", null, kinds, { isMusic: false })).toBe(2);
	});

	test("the 0 sentinel disables a kind override", () => {
		expect(isActiveKindSpeed(0)).toBe(false);
		expect(isActiveKindSpeed(undefined)).toBe(false);
		expect(isActiveKindSpeed(Number.NaN)).toBe(false);
		expect(isActiveKindSpeed(1)).toBe(true);
		expect(resolveEffectiveSpeed(2, "", null, { musicSpeed: 0 }, { isMusic: true })).toBe(2);
	});

	test("shorts beats music when several kinds match", () => {
		const allKinds = { isMusic: true, isShorts: true };
		expect(resolveKindSpeed(kinds, allKinds)).toBe(0.5);
		expect(resolveKindSpeed(kinds, { isMusic: true })).toBe(1);
		expect(resolveKindSpeed(kinds, {})).toBeNull();
		expect(resolveKindSpeed(undefined, allKinds)).toBeNull();
	});
});
