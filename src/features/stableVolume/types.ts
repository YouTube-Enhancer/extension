/** The states the feature can force YouTube's Stable Volume (DRC) setting into. */
export type StableVolumeMode = (typeof stableVolumeModes)[number];
export const stableVolumeModes = ["off", "on"] as const;
