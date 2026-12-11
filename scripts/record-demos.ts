/**
 * Records the registered demo scenarios and encodes them for the website
 * (plan 002). One scenario at a time, never concurrently with `pnpm test`
 * (same YouTube throttle rule as the E2E suite).
 *
 *   pnpm demos                                        record + encode every scenario
 *   pnpm demos -- --only scrollWheelVolumeControl     one scenario (repeatable)
 *   pnpm demos -- --browser firefox                   record with Firefox
 *   pnpm demos -- --no-encode                         record only
 *   pnpm demos -- --encode-only                       re-encode from the manifest
 *
 * Output lands in `demos/out/` (gitignored). Copying into the website repo
 * is a separate, explicit step: `pnpm demos:emit`.
 */
import { encodeAll } from "./demos/encode";
import { loadManifest, runScenario } from "./demos/runScenario";
import { scenarios } from "./demos/scenarios";

const log = (message: string) => console.log(`[demos] ${message}`);

type CliOptions = {
	browser: "chromium" | "firefox";
	encodeOnly: boolean;
	noEncode: boolean;
	only: string[];
};

async function main(): Promise<void> {
	const options = parseArgs(process.argv.slice(2));

	if (options.encodeOnly) {
		encodeAll(await loadManifest());
		return;
	}

	const selected =
		options.only.length > 0
			? options.only.map((id) => {
					const scenario = scenarios.find((candidate) => candidate.id === id);
					if (!scenario) {
						throw new Error(
							`unknown scenario "${id}" (registered: ${scenarios.map((s) => s.id).join(", ") || "none"})`
						);
					}
					return scenario;
				})
			: scenarios;
	if (selected.length === 0) {
		throw new Error("no scenarios registered — add one to scripts/demos/scenarios/index.ts");
	}

	const recorded: string[] = [];
	const failures: string[] = [];
	for (const scenario of selected) {
		log(`recording ${scenario.id} (${scenario.pageType}${scenario.audio ? ", audio" : ""})…`);
		try {
			await runScenario(scenario, options.browser);
			recorded.push(scenario.id);
			log(`recorded ${scenario.id}`);
		} catch (error) {
			failures.push(`${scenario.id}: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	if (recorded.length > 0 && !options.noEncode) {
		try {
			encodeAll(await loadManifest(), recorded);
		} catch (error) {
			failures.push(error instanceof Error ? error.message : String(error));
		}
	}

	log(
		`done: ${recorded.length} recorded, ${failures.length} failed` +
			(options.noEncode ? " (encode skipped)" : "")
	);
	if (failures.length > 0) {
		throw new Error(failures.join("\n"));
	}
}

function parseArgs(argv: string[]): CliOptions {
	const options: CliOptions = { browser: "chromium", encodeOnly: false, noEncode: false, only: [] };
	// Queue rather than index mutation: oxlint's prefer-destructuring flags
	// `const x = argv[i]`, and shift() reads the same way without it.
	const rest = [...argv];
	while (rest.length > 0) {
		const arg = rest.shift();
		if (arg === "--only") {
			const value = rest.shift();
			if (!value) throw new Error("--only needs a scenario id");
			options.only.push(value);
		} else if (arg === "--browser") {
			const value = rest.shift();
			if (value !== "chromium" && value !== "firefox") {
				throw new Error(`--browser must be chromium or firefox, got "${value ?? ""}"`);
			}
			options.browser = value;
		} else if (arg === "--encode-only") {
			options.encodeOnly = true;
		} else if (arg === "--no-encode") {
			options.noEncode = true;
		} else {
			throw new Error(`unknown argument "${arg}"`);
		}
	}
	if (options.encodeOnly && options.noEncode)
		throw new Error("--encode-only and --no-encode conflict");
	return options;
}

main().catch((error) => {
	console.error("[demos] FAILED:", error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
