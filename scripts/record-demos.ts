/**
 * Records the registered demo scenarios and encodes them for the website
 *. One scenario at a time, never concurrently with `pnpm test`
 * (same YouTube throttle rule as the E2E suite).
 *
 *   pnpm demos                                        record + encode every scenario
 *   pnpm demos -- --stale                             only new or changed scenarios
 *                                                      (content hash vs the manifest;
 *                                                      unchanged clips are skipped)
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
import {
	DEFAULT_RECORD_SIZE,
	loadManifest,
	runScenario,
	updateScenarioHashes
} from "./demos/runScenario";
import { computeScenarioHash, newestInputMtimeMs } from "./demos/scenarioHash";
import { scenarios } from "./demos/scenarios";
import { CapabilityBlockedError } from "./demos/subjectCapabilities";

const log = (message: string) => console.log(`[demos] ${message}`);

type CliOptions = {
	browser: "chromium" | "firefox";
	ci: boolean;
	encodeOnly: boolean;
	noEncode: boolean;
	only: string[];
	stale: boolean;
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
	const selected = options.stale
		? await selectStaleScenarios(options.ci)
		: options.only.length > 0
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
	if (scenarios.length === 0) {
		throw new Error("no scenarios registered — add one to scripts/demos/scenarios/index.ts");
	}
	if (selected.length === 0) {
		if (options.stale) {
			log("done: nothing new or changed");
			return;
		}
		throw new Error("no scenarios selected");
	}

	const recorded: string[] = [];
	const failures: string[] = [];
	const blocked: string[] = [];
	for (const scenario of selected) {
		log(`recording ${scenario.id} (${scenario.pageType}${scenario.audio ? ", audio" : ""})…`);
		try {
			await runScenario(scenario, options.browser);
			recorded.push(scenario.id);
			log(`recorded ${scenario.id}`);
		} catch (error) {
			if (error instanceof CapabilityBlockedError) {
				// Declared subject unsatisfiable on this account/pages: a named
				// verdict, not a failure — no clip is recorded, nothing is faked.
				blocked.push(error.message);
				log(`BLOCKED ${error.message}`);
				continue;
			}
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
		`done: ${recorded.length} recorded, ${failures.length} failed, ${blocked.length} blocked` +
			(options.noEncode ? " (encode skipped)" : "")
	);
	for (const verdict of blocked) log(`blocked: ${verdict}`);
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
		only: [],
		stale: false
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
		} else if (arg === "--stale") {
			options.stale = true;
		} else if (arg === "--ci") {
			options.ci = true;
		} else {
			throw new Error(`unknown argument "${arg}"`);
		}
	}
	if (options.encodeOnly && options.noEncode)
		throw new Error("--encode-only and --no-encode conflict");
	if (options.stale && options.only.length > 0) throw new Error("--stale and --only conflict");
	if (options.stale && options.encodeOnly) throw new Error("--stale and --encode-only conflict");
	return options;
}

/**
 * `--stale` selection: the clips whose recorded pixels no longer match
 * their source. New scenarios (missing from the manifest) and entries whose
 * recorded hash differs are recorded; entries predating the hash field adopt
 * the current hash when every input file predates the recording (the
 * recorded pixels provably match the current files), so the field can be
 * backfilled without a full pass. Any input edited after the recording,
 * including the shared caption and badge modules (which invalidate every
 * clip at once), keeps the entry stale. An entry recorded at another size
 * (the 720p era, before sizes were stored) is stale on size alone: its
 * frame is not the frame the current default would record.
 */
async function selectStaleScenarios(ci: boolean): Promise<DemoScenario[]> {
	const manifest = await loadManifest();
	const byId = new Map(manifest.entries.map((entry) => [entry.id, entry]));
	const stale: DemoScenario[] = [];
	const fresh: string[] = [];
	const adoptable = new Map<string, string>();
	for (const scenario of scenarios) {
		if (ci && (scenario.requiresAuth || scenario.pageType === "live")) continue;
		const entry = byId.get(scenario.id);
		if (!entry) {
			stale.push(scenario); // never recorded: a new feature
			continue;
		}
		const wanted = scenario.recordSize ?? DEFAULT_RECORD_SIZE;
		if (entry.recordSize?.width !== wanted.width || entry.recordSize?.height !== wanted.height) {
			stale.push(scenario); // recorded at another size (the 720p era)
			continue;
		}
		const hash = computeScenarioHash(scenario.id);
		if (entry.scenarioHash === hash) {
			fresh.push(scenario.id);
			continue;
		}
		if (!entry.scenarioHash) {
			const recordedMs = Date.parse(entry.recordedAt);
			if (Number.isFinite(recordedMs) && newestInputMtimeMs(scenario.id) <= recordedMs) {
				adoptable.set(scenario.id, hash);
				fresh.push(scenario.id);
				continue;
			}
		}
		stale.push(scenario); // changed since the recording
	}
	if (adoptable.size > 0) {
		const adopted = await updateScenarioHashes(adoptable);
		log(`stale: adopted hashes for ${adopted.length} clip(s) recorded before hashing existed`);
	}
	log(`stale: ${stale.length} to record, ${fresh.length} already fresh`);
	return stale;
}

main().catch((error) => {
	console.error("[demos] FAILED:", error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
