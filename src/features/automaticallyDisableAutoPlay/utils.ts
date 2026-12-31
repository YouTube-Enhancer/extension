/**
 * Whether playback has reached the end of a finished stream, for the stream-end guard.
 *
 * A live broadcast reports an infinite (or sliding-window) duration and stays near its edge the
 * whole time, so a finite duration alone cannot mean "ended": the caller gates on the player no
 * longer reporting the video as live, which only flips once the broadcast is actually over. The
 * percent/seconds bounds mirror stopShortsAtEnd's end crossing, so a timeupdate cadence step near
 * the end cannot jump past the earlier of the two.
 */
export function isStreamEndCrossing(current: number, duration: number, isLive: boolean): boolean {
	if (isLive || !Number.isFinite(duration) || duration <= 0) return false;
	if (!Number.isFinite(current) || current < 0) return false;
	return current >= Math.min(duration - 0.25, duration * 0.99);
}
