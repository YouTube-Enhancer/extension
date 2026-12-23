import { describe, expect, it } from "vitest";

import { createAudioTrackSwitcher } from "@/src/utils/player/audioTrack/switcher";

// Characterization pins for the switcher's decisions. Only the empty-state decision is pure:
// every other path reaches browser state beyond a mockable player container. `getPlayerContainer`
// is module-local to switcher.ts (not an import, so `vi.mock` cannot seam it) and reads `document`,
// and `resolvePlayerVideoId` reads `window.location.href`. Per the plan 012 contract those pins
// moved to NOTES instead of a fake-global harness.
describe("createAudioTrackSwitcher", () => {
	it("makeRestoreTask resolves true immediately when no track is saved", async () => {
		const switcher = createAudioTrackSwitcher();
		await expect(switcher.makeRestoreTask()()).resolves.toBe(true);
	});
});
