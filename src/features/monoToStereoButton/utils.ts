import type { Nullable } from "@/src/types";

import { getAudioEngine } from "@/src/utils/audioEngine";

let splitter: Nullable<ChannelSplitterNode> = null;
let merger: Nullable<ChannelMergerNode> = null;
let gainL: Nullable<GainNode> = null;
let gainR: Nullable<GainNode> = null;

export function disableMonoToStereo(): void {
	const engine = getAudioEngine();
	if (!engine || !engine.monoEnabled) return;

	engine.input.disconnect();
	engine.source.disconnect();

	engine.source.connect(engine.volumeGain);
	engine.input = engine.source;
	engine.monoEnabled = false;

	splitter = null;
	merger = null;
	gainL = null;
	gainR = null;
}

export function enableMonoToStereo(): void {
	const engine = getAudioEngine();
	/**
	 * The engine carries the state, not a module flag: a navigation that swaps the video element
	 * rebuilds the engine with no graph on it, and only the engine knows whether this one is wired.
	 * `getAudioEngine` already rebinds to the current video, so the guard below is always about
	 * the video that is playing now.
	 */
	if (!engine || engine.monoEnabled) return;

	const { context, input, volumeGain } = engine;

	splitter = context.createChannelSplitter(1);
	merger = context.createChannelMerger(2);

	gainL = context.createGain();
	gainR = context.createGain();

	input.disconnect();

	input.connect(splitter);
	splitter.connect(gainL, 0);
	splitter.connect(gainR, 0);

	gainL.connect(merger, 0, 0);
	gainR.connect(merger, 0, 1);

	merger.connect(volumeGain);

	engine.input = merger;
	engine.monoEnabled = true;
}

export function isMonoStereoEnabled(): boolean {
	const { engine } = window;
	// An engine whose <video> left the document converts nothing, whatever it remembers.
	if (!engine || !engine.source.mediaElement.isConnected) return false;
	return engine.monoEnabled;
}
