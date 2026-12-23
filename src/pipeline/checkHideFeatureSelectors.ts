import generateHideFeatureSelectors, {
	isHideFeatureSelectorsUpToDate
} from "./steps/generateHideFeatureSelectors";

/**
 * `pnpm run lint:hide-selectors`: fails when __tests__/__generated__/hideFeatureSelectors.ts does
 * not match a fresh emit from the hide features' CSS. Wired into lint and typecheck so specs and
 * demo scripts never assert against selectors describing the old DOM.
 */
void (async () => {
	const write = process.argv.includes("--write");
	try {
		if (write) {
			await generateHideFeatureSelectors();
			console.log("[Build Pipeline] Hide feature selectors regenerated");
			return;
		}
		if (await isHideFeatureSelectorsUpToDate()) {
			console.log("[Build Pipeline] Hide feature selectors are up to date");
			return;
		}
		console.error(
			[
				"[Build Pipeline] Hide feature selectors are stale.",
				"Run `pnpm run lint:hide-selectors -- --write` (or `pnpm run build`) and commit",
				"src/features/__tests__/__generated__/hideFeatureSelectors.ts.",
				"Source of truth: the hide features' index.css files."
			].join("\n")
		);
		process.exit(1);
	} catch (error) {
		console.error("[Build Pipeline] Hide feature selectors check failed:", error);
		process.exit(1);
	}
})();
