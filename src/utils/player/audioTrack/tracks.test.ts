import { describe, expect, it } from "vitest";

import {
	findPreferredTrack,
	getTrackLanguage,
	resolveAudioTrackPreferenceOwner
} from "@/src/utils/player/audioTrack/tracks";

/** A track shaped like the player's, with the descriptor fields on the object itself. */
function track(id: string, name: string, { isAutoDubbed = false, isDefault = false } = {}) {
	// The original carries caption tracks, which is how correctDefaultFlags tells it apart.
	return { captionTracks: isDefault ? [{}] : [], id, isAutoDubbed, isDefault, name };
}

// The track list YouTube returned for Zp986RMLBD0 (English original plus creator dubs).
const tracks = [
	track("en-US.4", "English (US) original", { isDefault: true }),
	track("fr.3", "French"),
	track("de.3", "German"),
	track("pt.3", "Portuguese"),
	track("pt-BR.3", "Portuguese (BR)"),
	track("es.3", "Spanish"),
	track("es-419.3", "Spanish (Latin America)")
];

function pick(
	languages: string[],
	list: Record<string, unknown>[] = tracks,
	allowAutoDubbed = false
) {
	return findPreferredTrack(list, { allowAutoDubbed, languages })?.id ?? null;
}

describe("getTrackLanguage", () => {
	it("drops the track-kind suffix and lowercases", () => {
		expect(getTrackLanguage("es-419.3")).toBe("es-419");
		expect(getTrackLanguage("en-US.4")).toBe("en-us");
		expect(getTrackLanguage("zh-Hans.3")).toBe("zh-hans");
		expect(getTrackLanguage("und")).toBe("und");
	});
});

describe("findPreferredTrack", () => {
	it("falls back to the original track with no preferences", () => {
		expect(pick([])).toBe("en-US.4");
		expect(pick(["", ""])).toBe("en-US.4");
	});

	it("takes the first preference the video offers", () => {
		expect(pick(["ja", "es-419", "fr"])).toBe("es-419.3");
	});

	it("falls back to the original when nothing matches", () => {
		expect(pick(["ja", "ko"])).toBe("en-US.4");
	});

	it("prefers an exact match for a bare language code", () => {
		expect(pick(["pt"])).toBe("pt.3");
		expect(pick(["es"])).toBe("es.3");
	});

	it("lets a bare code match a regional track when there is no exact one", () => {
		const regionalOnly = [
			track("en-US.4", "English (US) original", { isDefault: true }),
			track("es-419.3", "Spanish (Latin America)")
		];
		expect(pick(["es"], regionalOnly)).toBe("es-419.3");
		expect(pick(["en"], regionalOnly)).toBe("en-US.4");
	});

	it("does not widen a regional code to other regions", () => {
		const list = [
			track("en-US.4", "English (US) original", { isDefault: true }),
			track("es.3", "Spanish")
		];
		expect(pick(["es-419"], list)).toBe("en-US.4");
	});

	it("matches codes case-insensitively", () => {
		expect(pick(["PT-br"])).toBe("pt-BR.3");
	});

	it("skips auto-dubbed tracks unless allowed", () => {
		const list = [
			track("en-US.4", "English (US) original", { isDefault: true }),
			track("ja.10", "Japanese (auto-dubbed)", { isAutoDubbed: true }),
			track("ko.10", "Korean (auto-dubbed)", { isAutoDubbed: true })
		];
		expect(pick(["ja"], list)).toBe("en-US.4");
		expect(pick(["ja"], list, true)).toBe("ja.10");
	});

	it("ignores the placeholder track", () => {
		const list = [track("und", "Default"), ...tracks];
		expect(pick(["und"], list)).toBe("en-US.4");
	});

	// SUSPECT: correctDefaultFlags promotes the auto-dub to default when its isAutoDubbed is
	// the only single-true top-level boolean (no caption tracks on the original in this fixture
	// to outvote it), and findPreferredTrack used to trust that flag blindly.
	// Characterization was pinned first (current behavior selected the dub, "pt.10"); the
	// desired assertion below is the doc comment's contract: among several tracks in one
	// language the original wins.
	it("keeps the original ahead of an auto-dub when flag correction marks the dub default", () => {
		const list = [
			track("pt.3", "Portuguese"),
			track("pt.10", "Portuguese (auto-dubbed)", { isAutoDubbed: true })
		];
		expect(pick(["pt"], list, true)).toBe("pt.3");
	});
});

describe("resolveAudioTrackPreferenceOwner", () => {
	it("hands preferredAudioLanguage the decision when both are enabled", () => {
		expect(
			resolveAudioTrackPreferenceOwner({
				defaultToOriginalAudioTrack: { enabled: true },
				preferredAudioLanguage: { enabled: true }
			})
		).toBe("preferredAudioLanguage");
	});

	it("hands defaultToOriginalAudioTrack the decision when only it is enabled", () => {
		expect(
			resolveAudioTrackPreferenceOwner({
				defaultToOriginalAudioTrack: { enabled: true },
				preferredAudioLanguage: { enabled: false }
			})
		).toBe("defaultToOriginalAudioTrack");
	});

	it("hands preferredAudioLanguage the decision when only it is enabled", () => {
		expect(
			resolveAudioTrackPreferenceOwner({
				defaultToOriginalAudioTrack: { enabled: false },
				preferredAudioLanguage: { enabled: true }
			})
		).toBe("preferredAudioLanguage");
	});

	it("hands nobody the decision when neither is enabled", () => {
		expect(
			resolveAudioTrackPreferenceOwner({
				defaultToOriginalAudioTrack: { enabled: false },
				preferredAudioLanguage: { enabled: false }
			})
		).toBe("none");
	});
});
