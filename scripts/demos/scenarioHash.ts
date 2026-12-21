import { createHash } from "crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { dirname, join, resolve } from "path";

const DEMOS_DIR = join(process.cwd(), "scripts", "demos");
const SCENARIOS_DIR = join(DEMOS_DIR, "scenarios");
/**
 * Shared modules every clip's pixels can depend on (caption text and
 * position, gesture badges), hashed in even when a scenario reaches them
 * through a helper or an inline evaluate rather than a direct import.
 */
const SHARED_MODULES = ["actionOverlay.ts", "captions.ts"].map((name) => join(DEMOS_DIR, name));

/**
 * Content hash of everything that decides a clip's pixels (see
 * {@link scenarioHashInputs}); recorded into the manifest alongside the
 * clip and compared by `pnpm demos -- --stale`.
 */
export function computeScenarioHash(id: string): string {
	const hash = createHash("sha256");
	for (const path of scenarioHashInputs(id)) hash.update(" ").update(readFileSync(path, "utf8"));
	return hash.digest("hex");
}

/** Newest mtime across a scenario's inputs, in ms since epoch. */
export function newestInputMtimeMs(id: string): number {
	let newest = 0;
	for (const path of scenarioHashInputs(id)) newest = Math.max(newest, statSync(path).mtimeMs);
	return newest;
}

/**
 * The files whose contents decide a clip's pixels: every scenario file that
 * declares the clip's id, the shared caption and badge modules, and those
 * files' transitive value imports (helpers, other shared modules). Type-only
 * imports are skipped because types cannot change pixels, and
 * infrastructure (the runner, encoder, trim marker) never enters the
 * graph: changing those warrants a deliberate full pass, not a per-clip
 * judgement.
 *
 * @param id clip id (`id:` field in a scenario file)
 * @returns unique input paths in a stable order
 */
export function scenarioHashInputs(id: string): string[] {
	const roots = scenarioFiles()
		.map((name) => join(SCENARIOS_DIR, name))
		.filter((path) => declaresId(readFileSync(path, "utf8"), id));
	if (roots.length === 0) {
		throw new Error(
			`no scenario file declares id "${id}" (clip ids must be string literals in scripts/demos/scenarios/ so --stale can hash them)`
		);
	}
	const inputs = new Set<string>(SHARED_MODULES);
	const visited = new Set<string>();
	for (const root of roots) collectImports(root, inputs, visited);
	return [...inputs].sort();
}

/** Walks one file's value imports, adding each reachable file to `inputs`. */
function collectImports(file: string, inputs: Set<string>, visited: Set<string>): void {
	if (visited.has(file)) return;
	visited.add(file);
	inputs.add(file);
	for (const specifier of valueImportSpecifiers(readFileSync(file, "utf8"))) {
		const target = resolveSpecifier(file, specifier);
		if (target) collectImports(target, inputs, visited);
	}
}

/** Whether `source` contains the clip id as a literal `id: "<id>"` field. */
function declaresId(source: string, id: string): boolean {
	const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(`\\bid:\\s*["']${escaped}["']`).test(source);
}

/** Resolves a relative specifier against the importing file, or null. */
function resolveSpecifier(fromFile: string, specifier: string): null | string {
	if (!specifier.startsWith(".")) return null;
	const base = resolve(dirname(fromFile), specifier);
	for (const candidate of [base, `${base}.ts`, join(base, "index.ts")]) {
		if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
	}
	return null;
}

/** All scenario files except the registry (which declares no clip ids). */
function scenarioFiles(): string[] {
	return readdirSync(SCENARIOS_DIR)
		.filter((name) => name.endsWith(".ts") && name !== "index.ts")
		.sort();
}

/**
 * Relative import specifiers of `source`, skipping `import type` statements
 * (a type-only import cannot affect the recorded pixels) and bare module
 * specifiers (resolved against node_modules, never a demo input).
 */
function valueImportSpecifiers(source: string): string[] {
	const specs: string[] = [];
	for (const match of source.matchAll(/\bimport\s+(type\s+)?[^;]*from\s*"([^"]+)"/g)) {
		if (!match[1]) specs.push(match[2]);
	}
	for (const match of source.matchAll(/\bimport\s+"([^"]+)"/g)) specs.push(match[1]);
	return specs;
}
