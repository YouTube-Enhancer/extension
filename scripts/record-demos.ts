/**
 * Records the registered demo scenarios and encodes them for the website
 *. One scenario at a time, never concurrently with `pnpm test`
 * (same YouTube throttle rule as the E2E suite).
 *
 *   pnpm demos                                        record + encode every scenario
 *   pnpm demos -- --only scrollWheelVolumeControl     one scenario (repeatable)
 *   pnpm demos -- --browser firefox                   record with Firefox
 *   pnpm demos -- --no-encode                         record only
 *   pnpm demos -- --encode-only                       re-encode from the manifest
 *   pnpm demos -- --ci                                CI mode: skip requiresAuth
 *                                                      and live-page scenarios (with
 *                                                      --only: reject them by name)
 *
 * Output lands in `demos/out/` (gitignored). Copying into the website repo
 * is a separate, explicit step: `pnpm demos:emit`.
 */
import type { DemoScenario } from "./demos/types";

import { encodeAll } from "./demos/encode";
import { loadManifest, runScenario } from "./demos/runScenario";
import { scenarios } from "./demos/scenarios";

const log = (message: string) => console.log(`[demos] ${message}`);

type CliOptions = {
	browser: "chromium" | "firefox";
	ci: boolean;
	encodeOnly: boolean;
	noEncode: boolean;
	only: string[];
};

async function main(): Promise<void> {
	const options = parseArgs(process.argv.slice(2));

	if (options.encodeOnly) {
		// `--only` narrows this too: re-encoding every clip to refresh one is
		// pointless churn.
		encodeAll(await loadManifest(), options.only.length > 0 ? options.only : undefined);
		return;
	}

	// CI mode: runners carry no auth profile and live
	// fixtures throttle their IPs — named rejection with --only, silent
	// skip in a full run so one bad id can't sink the batch.
	const rejectForCi = (scenario: DemoScenario) => {
		if (scenario.requiresAuth) {
			throw new Error(
				`${scenario.id}: requiresAuth — CI runners have no playwright/.auth-profile; record it locally`
			);
		}
		if (scenario.pageType === "live") {
			throw new Error(
				`${scenario.id}: pageType "live" — live fixtures throttle runner IPs; record it locally`
			);
		}
	};
	const selected =
		options.only.length > 0
			? options.only.map((id) => {
					const scenario = scenarios.find((candidate) => candidate.id === id);
					if (!scenario) {
						throw new Error(
							`unknown scenario "${id}" (registered: ${scenarios.map((s) => s.id).join(", ") || "none"})`
						);
					}
					if (options.ci) rejectForCi(scenario);
					return scenario;
				})
			: options.ci
				? (() => {
						const skipped = scenarios.filter(
							(scenario) => scenario.requiresAuth || scenario.pageType === "live"
						);
						if (skipped.length > 0) {
							log(`ci: skipping ${skipped.map((s) => s.id).join(", ")} (requiresAuth or live)`);
						}
						return scenarios.filter(
							(scenario) => !scenario.requiresAuth && scenario.pageType !== "live"
						);
					})()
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
	const options: CliOptions = {
		browser: "chromium",
		ci: false,
		encodeOnly: false,
		noEncode: false,
		only: []
	};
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
		} else if (arg === "--ci") {
			options.ci = true;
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
