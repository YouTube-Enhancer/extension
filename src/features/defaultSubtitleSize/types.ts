/**
 * The caption font sizes YouTube's own Subtitles/CC -> Options -> Font size menu offers.
 * The values carry their `%` on purpose: the stored-settings parser (`parseStoredValue` /
 * `convertNumericStrings` in utils/config/utils) rewrites numeric strings to numbers, so a
 * bare `"200"` would arrive at the embedded boundary as the number 200 and fail this enum.
 * The matching `fontSizeIncrement` each size persists is mapped in index.ts.
 */
export const defaultSubtitleSizes = ["50%", "75%", "100%", "150%", "200%", "300%", "400%"] as const;

export type DefaultSubtitleSize = (typeof defaultSubtitleSizes)[number];
