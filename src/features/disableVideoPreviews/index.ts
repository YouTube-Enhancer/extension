import "./index.css";

import { createConfigToggleFeature } from "@/src/features/_registry/createConfigToggleFeature";
import { modifyElementClassList } from "@/src/utils/dom/classList";

import { metadata } from "./index.metadata";

const BODY_CLASS = "yte-disable-video-previews";

/**
 * Video-card hosts on this feature's pages (home, search, subscriptions, watch). The list mirrors
 * the concept of showExactUploadDate's CARD_HOST_SELECTOR (features never import each other's
 * internals), minus ytd-channel-video-player-renderer - that one can host a real embedded player
 * on channel pages, which this feature's includePages never covers - plus
 * ytd-playlist-panel-video-renderer for the watch up-next panel. A `<video>` inside a video card
 * can only be a preview: the main player, its theater and miniplayer variants and the masthead
 * player all sit under `#movie_player` outside every card host (probed: every video chain seen on
 * the four included pages, including the miniplayer state).
 */
const CARD_HOSTS = [
	"yt-lockup-view-model",
	"ytd-rich-item-renderer",
	"ytd-video-renderer",
	"ytd-compact-video-renderer",
	"ytd-playlist-video-renderer",
	"ytd-list-video-renderer",
	"ytd-playlist-panel-video-renderer"
];

/**
 * Every host a preview can render in, covering YouTube's observed presentations:
 * - the browse overlay (`#video-preview` > loader > `ytd-video-preview`, player at
 *   `#inline-preview-player`) - what home/search/subscriptions activation uses;
 * - an inline player inside the hovered card's thumbnail (`ytd-thumbnail` /
 *   `yt-thumbnail-view-model`);
 * - a video inside the card itself (the `CARD_HOSTS` catch-all above);
 * - `animated-thumbnail-overlay-view-model`, the component the user's watcher named on their
 *   Chrome session (#864): the host is light DOM and renders its media (the bundle shows it
 *   wrapping YouTube's core image component, `ytCoreImageHost`) inside itself, so the host is
 *   hidden directly - that kills image, canvas and shadow-rooted video alike, and keeps the
 *   exact sub-container from ever mattering again.
 * Probed live: the main player, the miniplayer and the masthead player are never inside any of
 * these hosts.
 */
const PREVIEW_HOSTS = [
	"#video-preview",
	"ytd-video-preview",
	"#inline-preview-player",
	"[data-ytd-video-preview-hit-box]",
	"ytd-thumbnail",
	"yt-thumbnail-view-model",
	...CARD_HOSTS,
	"animated-thumbnail-overlay-view-model"
];
/** Host list for `closest()`: each alternative is a complete selector, so a plain join is right. */
const PREVIEW_HOST_SELECTOR = PREVIEW_HOSTS.join(", ");
/**
 * The preview videos themselves. The descendant combinator has to be applied to every member of the
 * list: joining the hosts and appending ` video` once would only qualify the last member, leaving
 * the containers themselves in the result (probed: the sweep then threw `video.pause is not a
 * function` on `#video-preview` and aborted, letting a preview that was already playing run on).
 */
const PREVIEW_VIDEO_SELECTOR = PREVIEW_HOSTS.map((host) => `${host} video`).join(", ");

/**
 * Stops a preview that was already playing when the feature switched on mid-hover: the listener
 * only catches plays that start after it is attached.
 */
function pauseExistingPreviews(): void {
	for (const video of document.querySelectorAll(PREVIEW_VIDEO_SELECTOR)) {
		if (video instanceof HTMLVideoElement && !video.paused) video.pause();
	}
	for (const host of document.querySelectorAll(PREVIEW_HOST_SELECTOR)) {
		pauseVideosInShadow(host);
	}
}

/**
 * Capture-phase handler for `play`: the preview loader starts its video the instant the pointer
 * rests on a card, and with the container hidden that playback would be invisible but still
 * running (probed: `display:none` alone leaves the preview video playing). Pausing here stops it
 * before any media is fetched; the `closest()` scope keeps the main player, the masthead player
 * and every other page video out of it. Probed live: YouTube calls `play()` once per hover and
 * does not retry against the pause - no loop, no page errors.
 *
 * This listener only ever sees light-DOM videos: a `play` fired inside a shadow root is not
 * composed (probed: `composed:false`), so it never reaches the document. Shadow media is
 * covered by the enable-time sweep below plus the CSS hide of the host.
 */
function pausePreviewPlayback(event: Event): void {
	const { target } = event;
	if (target instanceof HTMLVideoElement && target.closest(PREVIEW_HOST_SELECTOR)) {
		target.pause();
	}
}

/**
 * Pauses the videos inside a host's open shadow root. This is the only pause path shadow media
 * gets: `play` is not composed (probed), so the document listener never sees those plays - the
 * sweep runs at every apply (enable/configChange/navigate), and the CSS hide of the host is the
 * guarantee that anything starting later never renders (YouTube's previews are force-muted, so
 * a hidden one is also silent). Best-effort by design: a closed root is unreachable
 * (`shadowRoot` is null) and falls back to the CSS hide alone.
 */
function pauseVideosInShadow(host: Element): void {
	const videos = host.shadowRoot?.querySelectorAll("video");
	if (!videos) return;
	for (const video of videos) {
		if (video instanceof HTMLVideoElement && !video.paused) video.pause();
	}
}

/**
 * The applied state is a body class plus one document listener, so this runs through the
 * config-toggle factory: `apply` receives the config on enable/configChange/navigate and `null`
 * on disable, and every branch is idempotent (a repeated `addEventListener` with the same
 * function reference and options is a DOM-level no-op, and the class toggling settles to the
 * same state), which is what keeps navigation re-applies from stacking listeners. Teardown
 * lives here rather than in a disposer because it must also run when a config write flips
 * `enabled` to false - the path a disposer cannot cover.
 */
export default createConfigToggleFeature(metadata, (config) => {
	const enabled = config?.enabled ?? false;
	modifyElementClassList(enabled ? "add" : "remove", {
		className: BODY_CLASS,
		element: document.body
	});
	if (enabled) {
		document.addEventListener("play", pausePreviewPlayback, true);
		pauseExistingPreviews();
	} else {
		document.removeEventListener("play", pausePreviewPlayback, true);
	}
});
