import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRepoRoot = (relativePath: string): string =>
	fileURLToPath(new URL(relativePath, import.meta.url));

/**
 * `compilerOptions.paths` out of `tsconfig.json`, the source of truth for the `@/...` specifiers.
 * tsconfig is JSONC, so its line and block comments are stripped before the parse.
 */
const readTsconfigPaths = (): Record<string, string[]> => {
	const raw = readFileSync(fromRepoRoot("./tsconfig.json"), "utf8");
	const json = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
	const parsed = JSON.parse(json) as { compilerOptions?: { paths?: Record<string, string[]> } };
	return parsed.compilerOptions?.paths ?? {};
};

/**
 * Prefix aliases for the `@/x/*` path entries, so the map grows with `paths` instead of being
 * hand-mirrored. Package paths (`youtubei.js/dist/*`, `vite/*`, ...) resolve through node_modules
 * and are not aliases.
 */
const deriveAliases = (): Record<string, string> => {
	const aliases: Record<string, string> = {};
	const paths = readTsconfigPaths();
	for (const specifier of Object.keys(paths)) {
		// The path entry is a one-element target list, e.g. `["./src/*"]`.
		const {
			[specifier]: [target]
		} = paths;
		if (!specifier.startsWith("@/") || !specifier.endsWith("/*") || !target) continue;
		const folder = target.replace(/^\.\//, "").replace(/\/\*$/, "");
		aliases[specifier.slice(0, -2)] = fromRepoRoot(`./${folder}`);
	}
	return aliases;
};

/**
 * Unit-test runner configuration.
 *
 * Only `*.test.ts` is collected so the `*.spec.ts` files on `playwright-testing` are never picked
 * up if the branches ever merge. The `resolve.alias` entries are derived from tsconfig's `paths`
 * (see `deriveAliases`) so tests can import product modules through the same `@/...` specifiers
 * the source uses.
 */
export default defineConfig({
	resolve: {
		alias: deriveAliases()
	},
	test: {
		include: ["**/*.test.ts"]
	}
});
