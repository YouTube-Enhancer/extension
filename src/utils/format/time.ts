export type VideoTimestampFormat = "auto" | "hhmmss" | "milliseconds" | "mmss";
/**
 * Formats a duration in seconds since the start of the video as a timestamp. "auto" omits hours
 * when the duration is under an hour; "hhmmss" always shows all three units; "mmss" never shows
 * hours; "milliseconds" is "auto" with a three-digit fractional second appended. Each unit is
 * zero-padded, the whole-second part is floored, and the result is never negative.
 * @param {number} seconds - The number of seconds.
 * @param {VideoTimestampFormat} format - The format to use.
 * @returns {string} The formatted timestamp.
 */
export function formatVideoTimestamp(
	seconds: number,
	format: VideoTimestampFormat = "auto"
): string {
	const clampedSeconds = Math.max(0, seconds);
	const totalSeconds = Math.floor(clampedSeconds);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const secs = totalSeconds % 60;
	const paddedHours = hours.toString().padStart(2, "0");
	const paddedMinutes = minutes.toString().padStart(2, "0");
	const paddedSeconds = secs.toString().padStart(2, "0");
	let timestamp: string;
	if (format === "hhmmss") {
		timestamp = `${paddedHours}:${paddedMinutes}:${paddedSeconds}`;
	} else if (format === "mmss") {
		timestamp = `${paddedMinutes}:${paddedSeconds}`;
	} else if (hours > 0) {
		timestamp = `${paddedHours}:${paddedMinutes}:${paddedSeconds}`;
	} else {
		timestamp = `${paddedMinutes}:${paddedSeconds}`;
	}
	if (format !== "milliseconds") return timestamp;
	// Round the fraction for an accurate millisecond, but cap it at 999 so a value just under the
	// next second cannot carry over (1.9996 must stay 00:01.999, never 00:02.000).
	const milliseconds = Math.min(999, Math.round((clampedSeconds % 1) * 1000));
	return `${timestamp}.${milliseconds.toString().padStart(3, "0")}`;
}
/**
 * Converts a time string in the format "HH:MM:SS" to a number of seconds.
 * @param {string} timeString - The time string to convert.
 * @returns {number} The number of seconds represented by the time string.
 */
export function timeStringToSeconds(timeString: string): number {
	const parts = timeString.split(":").reverse();
	if (parts.length === 1) {
		const bareSeconds = parseInt(parts[0], 10);
		return Number.isNaN(bareSeconds) ? 0 : bareSeconds;
	}
	let seconds = 0;
	for (let i = 0; i < parts.length; i++) {
		seconds += parseInt(parts[i], 10) * Math.pow(60, i);
	}
	return seconds;
}
