import { beforeEach, describe, expect, test, vi } from "vitest";

import {
	INNERTUBE_CHUNK_SLOT,
	INNERTUBE_LOAD_TYPE,
	MESSAGE_ORIGIN,
	sendInnertubeLoadMessage
} from "@/src/utils/messaging";

/**
 * `sendInnertubeLoadMessage` posts on `window`, which Node has none of; the shim below stands in for the embedded
 * script's page world. Nothing else in the module touches a global at call time.
 */
const postMessage = vi.fn();
Object.defineProperty(globalThis, "window", {
	configurable: true,
	value: { postMessage }
});

beforeEach(() => {
	vi.clearAllMocks();
});

describe("innertube chunk contract", () => {
	test("pins the page-world slot name", () => {
		// The chunk writes it and the loader reads it; a rename on one side only would silently
		// hang the first Innertube use, so the string is asserted rather than merely imported.
		expect(INNERTUBE_CHUNK_SLOT).toBe("__yteInnertube");
	});

	test("posts the request_action shape the content-script relay forwards", () => {
		sendInnertubeLoadMessage();
		expect(postMessage).toHaveBeenCalledTimes(1);
		expect(postMessage).toHaveBeenCalledWith(
			{
				action: "request_action",
				data: undefined,
				origin: MESSAGE_ORIGIN,
				sequence: expect.any(Number) as number,
				source: "content",
				type: INNERTUBE_LOAD_TYPE
			},
			"*"
		);
		expect(INNERTUBE_LOAD_TYPE).toBe("innertube_load");
	});
});
