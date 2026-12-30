// The marks the feature leaves on the page. Shared with the specs.
/** Set on a video container while it is hidden for reaching the watched threshold. */
export const HIDDEN_ATTRIBUTE = "data-yte-hide-watched-hidden";
/**
 * YouTube's own watched indicator: the red progress bar rendered over a thumbnail. Two markups
 * exist side by side: the legacy renderer's `#progress` div (search, channel grids, sidebar) and
 * the lockup view-model's segment div (Home/subscriptions rich items, probed on a signed-in Home
 * feed Dec 2026). Both carry the watched percent as an inline width.
 */
export const PROGRESS_BAR_SELECTOR =
	"ytd-thumbnail-overlay-progress-bar-renderer #progress, .ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment";
