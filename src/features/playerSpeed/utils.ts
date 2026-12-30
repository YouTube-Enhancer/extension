import type { Nullable } from "@/src/types";

export type ChannelSpeedEntry = { id: string; speed: number };

/**
 * Per-video-kind speed overrides. `0` (or an unset/non-finite value) disables the override, so `1` stays
 * expressible as an active override - the core case is "Music back to 1x while the default is 2x".
 */
export type KindSpeeds = {
	musicSpeed?: number;
	shortsSpeed?: number;
};
export type VideoKinds = {
	isMusic?: boolean;
	isShorts?: boolean;
};

/** The per-channel speed entry for `channelId`, or null when no finite entry matches. */
export function getChannelSpeed(
	channelSpeeds: string | undefined,
	channelId: Nullable<string>
): Nullable<number> {
	if (!channelId) return null;
	const entry = parseChannelSpeeds(channelSpeeds).get(channelId);
	return entry !== undefined && Number.isFinite(entry) ? entry : null;
}

/** Whether a kind speed is an active override (a finite speed above the `0` off sentinel). */
export function isActiveKindSpeed(speed: number | undefined): boolean {
	return speed !== undefined && Number.isFinite(speed) && speed > 0;
}

export function parseChannelSpeeds(value: string | undefined): Map<string, number> {
	const result = new Map<string, number>();
	for (const line of (value ?? "").split("\n")) {
		const trimmed = line.trim();
		if (!trimmed) continue;
		const separatorIndex = trimmed.indexOf(":");
		if (separatorIndex <= 0) continue;
		const id = trimmed.slice(0, separatorIndex).trim();
		const speed = Number(trimmed.slice(separatorIndex + 1).trim());
		if (id && Number.isFinite(speed)) result.set(id, speed);
	}
	return result;
}

/**
 * Effective speed with the precedence: per-channel entry > per-kind override > global speed. The channel
 * rule is the most specific user rule, so it wins over the kind it happens to be playing.
 */
export function resolveEffectiveSpeed(
	speed: number,
	channelSpeeds: string | undefined,
	channelId: Nullable<string>,
	kindSpeeds?: KindSpeeds,
	kinds?: VideoKinds
): number {
	const channelSpeed = getChannelSpeed(channelSpeeds, channelId);
	if (channelSpeed !== null) return channelSpeed;
	return resolveKindSpeed(kindSpeeds, kinds ?? {}) ?? speed;
}

/**
 * The active kind override for a video, or null when no matching kind overrides. When several kinds
 * match at once (a music Short), the most specific surface wins: Shorts (the page itself) over
 * Music (the category).
 */
export function resolveKindSpeed(
	kindSpeeds: KindSpeeds | undefined,
	kinds: VideoKinds
): Nullable<number> {
	if (!kindSpeeds) return null;
	if (kinds.isShorts && isActiveKindSpeed(kindSpeeds.shortsSpeed))
		return kindSpeeds.shortsSpeed ?? null;
	if (kinds.isMusic && isActiveKindSpeed(kindSpeeds.musicSpeed))
		return kindSpeeds.musicSpeed ?? null;
	return null;
}

export function serializeChannelSpeeds(entries: ChannelSpeedEntry[]): string {
	return entries
		.map(
			({ id, speed }) =>
				`${id.trim()}:${Number.isFinite(speed) ? Math.round(speed * 10000) / 10000 : ""}`
		)
		.join("\n");
}
