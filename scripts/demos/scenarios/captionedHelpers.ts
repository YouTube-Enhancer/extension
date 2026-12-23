/**
 * Shared caption wrapper for the hide-* demos whose clip helper owns every
 * phase (hideFullscreenButton, hideMembersOnlyVideos, hideNextButton,
 * hideOfficialArtistVideosFromHomePage, hidePlayables, hideVideoDuration).
 * Not a feature: this module exports no scenario.
 */
import type { Page } from "@playwright/test";

import { hideCaption, showCaption } from "../captions";

/** A clip whose `run` is the phase body the caption wraps. */
type CaptionedClip = {
	run: (page: Page) => Promise<void>;
};

/**
 * Wraps a clip run in one caption spanning the whole clip (the phase order
 * every copy used): show, run, hide. The caption text is recorded output, so
 * a wording change forces a re-record of every clip that passes it.
 */
export function captioned(clip: CaptionedClip, text: string): (page: Page) => Promise<void> {
	return async (page: Page) => {
		await showCaption(page, text);
		await clip.run(page);
		await hideCaption(page);
	};
}
