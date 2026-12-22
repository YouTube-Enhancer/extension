import { resolve } from "path";
import { describe, expect, test } from "vitest";

import { resolveEntryTarget } from "./sponsorBlock";

const OUT_DIR = resolve(process.cwd(), "playwright-extensions", "sponsorblock");

describe("resolveEntryTarget", () => {
	test("resolves a plain nested name inside OUT_DIR", () => {
		expect(resolveEntryTarget("js/content.js")).toBe(resolve(OUT_DIR, "js", "content.js"));
	});

	test("rejects a .. traversal name", () => {
		expect(() => resolveEntryTarget("../evil.js")).toThrow("refusing to unpack entry outside");
	});

	test("rejects an absolute POSIX name", () => {
		expect(() => resolveEntryTarget("/etc/evil")).toThrow("refusing to unpack entry outside");
	});

	test("rejects a Windows absolute name", () => {
		expect(() => resolveEntryTarget("C:\\evil.js")).toThrow("refusing to unpack entry outside");
	});

	test("rejects an entry targeting OUT_DIR itself", () => {
		expect(() => resolveEntryTarget(".")).toThrow("refusing to unpack entry outside");
		expect(() => resolveEntryTarget("")).toThrow("refusing to unpack entry outside");
	});
});
