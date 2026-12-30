import type { Nullable, YouTubePlayerDiv } from "@/src/types";

import eventManager from "@/src/events/EventManager";
import { getInnertubeClient } from "@/src/utils/youtube";

type YtdAppWithStore = HTMLElement & { store?: { dispatch?: (action: unknown) => void } };

/**
 * How long the first click of a potential pair is held before its stock pause/play toggle is
 * replayed. Deliberate double-clicks to like land in fast succession (roughly 150-300ms), so this
 * sits at the low end of that range: an intentional pair still reads as one, and the single-click
 * lag this imposes while the feature is enabled stays as small as that allows. A slower pair reads
 * as two singles (pause, then resume) and simply does not like, matching stock behavior.
 */
const DOUBLE_CLICK_WINDOW_MS = 250;

/**
 * The likeStatusEntity key for a video, derived from a live key decoded 2026-12-29: a small protobuf
 * (field 2, length-delimited, carrying the videoId; then fields 4 = 62 and 5 = 1 as varints),
 * base64url-encoded and URI-escaped.
 */
function likeStatusEntityKey(videoId: string): string {
	const idBytes = new TextEncoder().encode(videoId);
	const bytes = [0x12, idBytes.length, ...idBytes, 0x20, 0x3e, 0x28, 0x01];
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return encodeURIComponent(btoa(binary).replaceAll("+", "-").replaceAll("/", "_"));
}

/**
 * Floats a heart up from the double-click point and fades it out, mirroring the mobile
 * double-tap-like feedback (an idea from the original 2025 attempt at this feature). Built with
 * DOM APIs and a static glyph, so no markup is ever parsed from a string.
 */
function spawnHeartAnimation(clientX: number, clientY: number): void {
	const heart = document.createElement("span");
	heart.className = "yte-double-click-like-heart";
	heart.textContent = "❤";
	heart.setAttribute("aria-hidden", "true");
	heart.style.cssText =
		"position:fixed;left:0;top:0;z-index:9999;pointer-events:none;color:#f00;font-size:84px;line-height:1;text-shadow:0 0 8px rgba(0,0,0,0.4);transition:transform 0.8s ease-in-out,opacity 0.8s ease-in-out";
	heart.style.transform = `translate(${clientX}px, ${clientY}px) translate(-50%, -50%)`;
	document.body.appendChild(heart);
	// Flush styles before the transition starts: without a reflow between the initial and final
	// transforms, the first paint already has opacity 0 applied and the heart never shows.
	void heart.offsetHeight;
	requestAnimationFrame(() => {
		heart.style.transform = `translate(${clientX}px, ${clientY - 100}px) translate(-50%, -50%) scale(1.5)`;
		heart.style.opacity = "0";
	});
	setTimeout(() => heart.remove(), 850);
}

/**
 * Syncs the page entity store after an out-of-band API like. Without this the store stays at
 * INDIFFERENT, so the next manual click on the like button likes again instead of unliking (a dead
 * click). Dispatching the ENTITY_LOADED mutation the page applies on its own like toggles keeps
 * store, button, and server in agreement (probed 2026-12-29: dispatch flips aria-pressed and the
 * next manual click sends removelike). Best-effort: the like itself has already committed
 * server-side if the store shape has moved.
 */
function syncLikeStatusEntity(videoId: string): void {
	try {
		const key = likeStatusEntityKey(videoId);
		const app = document.querySelector<YtdAppWithStore>("ytd-app");
		app?.store?.dispatch?.({
			payload: [
				{
					entityKey: key,
					payload: { likeStatusEntity: { key, likeStatus: "LIKE" } },
					type: "ENTITY_MUTATION_TYPE_REPLACE"
				}
			],
			type: "ENTITY_LOADED"
		});
	} catch {
		// Best-effort sync only; see above.
	}
}

export const setupDoubleClickLike = (
	playerContainer: YouTubePlayerDiv,
	video: HTMLVideoElement
) => {
	let pendingToggle: Nullable<ReturnType<typeof setTimeout>> = null;
	let likeInFlight = false;

	const isCurrentVideo = () =>
		video.isConnected &&
		document.querySelector("#shorts-player") === playerContainer &&
		document.querySelector("#shorts-player video") === video;

	// Replays the stock toggle YouTube would have run for a single click, after the held click
	// turned out not to be the first half of a double-click.
	const togglePlayback = () => {
		if (!isCurrentVideo()) return;
		if (video.paused) void video.play().catch(() => undefined);
		else video.pause();
	};

	const likeCurrentShort = (clientX: number, clientY: number) => {
		if (!isCurrentVideo()) return;
		const likeButton = document.querySelector<HTMLButtonElement>("like-button-view-model button");
		if (!likeButton || likeButton.getAttribute("aria-pressed") === "true" || likeInFlight) return;
		const videoId = window.location.pathname.match(/^\/shorts\/([^/?#]+)/)?.[1];
		if (!videoId) return;
		likeInFlight = true;
		// The view-model like button ignores scripted and synthetic clicks (probed 2026-12-29,
		// trusted input only), so like through the signed Innertube client instead. The
		// /like/like endpoint mirrors the web client's own like request, and the client is the
		// same signed one playlist writes use via getInnertubeClient.
		void (async () => {
			try {
				const youtube = await getInnertubeClient();
				await youtube.actions.execute("/like/like", { target: { videoId } });
				// Sync the entity store so the button and the next manual click agree with the
				// server, and set the attribute for immediate visual feedback.
				syncLikeStatusEntity(videoId);
				likeButton.setAttribute("aria-pressed", "true");
				spawnHeartAnimation(clientX, clientY);
			} catch (error) {
				console.warn("[yte] doubleClickLikeShorts: failed to like Short", error);
			} finally {
				likeInFlight = false;
			}
		})();
	};

	const onClickCapture = (event: MouseEvent) => {
		if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
			return;
		// Only direct clicks on the video are claimed; clicks on chrome (rail buttons, links)
		// keep their stock behavior untouched.
		if (event.target !== video) return;
		// Claim the click before YouTube's toggle handler can run, so a double-click never
		// flickers pause/play: the first click's toggle is held (below) and dropped entirely
		// when a second click completes the pair.
		event.preventDefault();
		event.stopPropagation();
		if (pendingToggle) {
			clearTimeout(pendingToggle);
			pendingToggle = null;
			likeCurrentShort(event.clientX, event.clientY);
			return;
		}
		pendingToggle = setTimeout(() => {
			pendingToggle = null;
			togglePlayback();
		}, DOUBLE_CLICK_WINDOW_MS);
	};

	// Bind to the video, not the container: #shorts-player carries a YouTube-installed own-property
	// addEventListener wrapper that swallows registrations on the container itself (probed 2026-12-29:
	// container listeners never fired; video/ancestor listeners and an ondblclick property handler did).
	// Capture on the video also runs before YouTube's toggle handler (probed: a capture listener there
	// observed the pre-toggle paused state).
	eventManager.addEventListener(video, "click", onClickCapture, "doubleClickLikeShorts", {
		capture: true
	});
};
