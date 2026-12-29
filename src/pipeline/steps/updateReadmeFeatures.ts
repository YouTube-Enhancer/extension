import { existsSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

import type {
	FeatureKeys,
	FeatureMetadata,
	FeatureSettingNode,
	SettingConfig
} from "@/src/features/_registry/types";
import type { Nullable, TSelectFunc } from "@/src/types";

import { compareSections } from "@/src/features/_registry/sectionOrder";
import { isGroupNode, isSettingNode } from "@/src/features/_registry/types";
import { createT, safeResolve, type TFunction, type TranslationRoot } from "@/src/pipeline/utils";
import terminalColorLog from "@/src/utils/logging";

import { loadFeatureMetadata } from "./loadFeatureMetadata";

type FeatureData = {
	component: SettingConfig<FeatureKeys>["component"];
	id: string;
	label: string;
	missingLabel: boolean;
	missingTitle: boolean;
	options?: string[];
	section: string;
	settingId: string;
	title: string;
};

type RenderedReadme = {
	current: string;
	next: string;
	path: string;
};

const startMarker =
	"<!-- YOUTUBE-ENHANCER-FEATURES-LIST:START - Do not remove or modify this section -->";
const endMarker = "<!-- YOUTUBE-ENHANCER-FEATURES-LIST:END -->";

/** True when the committed README already matches what the metadata generates. Used by `pnpm run lint:readme`. */
export async function isReadmeUpToDate(): Promise<boolean> {
	const rendered = await renderReadme();
	if (!rendered) return false;
	return rendered.next === rendered.current;
}

/**
 * Regenerates the feature list in README.md from the feature metadata. The README is a tracked file, so this runs in
 * every build, development included: a feature commit must carry its own README update.
 */
export default async function updateReadmeFeatures(): Promise<void> {
	const rendered = await renderReadme();
	if (!rendered) return;
	if (rendered.next === rendered.current) {
		terminalColorLog("README.md feature list is up to date", "success");
		return;
	}
	writeFileSync(rendered.path, rendered.next);
	terminalColorLog("README.md features generated successfully", "success");
}

function extractOptions<F extends FeatureKeys>(
	node: SettingConfig<F>,
	t: TFunction
): string[] | undefined {
	const nodeWithOptions = node as unknown as {
		optionsFrom?: () => { label: TSelectFunc; value: string }[];
	};
	const { optionsFrom } = nodeWithOptions;
	if (typeof optionsFrom !== "function") return undefined;
	try {
		const opts = optionsFrom();
		if (!Array.isArray(opts)) return undefined;
		return opts
			.map((opt: { label: TSelectFunc; value: string }) => safeResolve(opt.label, t))
			.filter(Boolean);
	} catch {
		return undefined;
	}
}

function extractSettings<F extends FeatureKeys>(
	metadata: FeatureMetadata<F>,
	t: TFunction
): FeatureData[] {
	const results: FeatureData[] = [];

	const walk = (node: FeatureSettingNode<F>, section: string) => {
		if (isGroupNode<F>(node)) {
			const nextSection =
				"section" in node && typeof node.section === "string" ? node.section : section;
			for (const child of node.children) {
				walk(child, nextSection);
			}
			return;
		}

		if (isSettingNode<F>(node)) {
			const resolvedSection =
				typeof node.section === "string" && node.section.length > 0
					? node.section
					: sectionFallback(section);
			const isCustomCssCode =
				metadata.id === "customCSS" &&
				(String(node.id) === "code" || String(node.id).endsWith(".code"));

			if (isCustomCssCode) {
				results.push({
					component: node.component,
					id: metadata.id,
					label: "CSS Code",
					missingLabel: false,
					missingTitle: false,
					options: undefined,
					section: resolvedSection || "miscellaneous",
					settingId: node.id,
					title: "Custom CSS code input"
				});
				return;
			}

			const label = safeResolve(node.label, t);
			const title = safeResolve(node.title, t);
			const options = extractOptions(node, t);

			results.push({
				component: node.component,
				id: metadata.id,
				label: label || `⚠️ missing_label (${node.id})`,
				missingLabel: !label,
				missingTitle: !title,
				options,
				section: resolvedSection || "⚠️ missing_section",
				settingId: node.id,
				title: title || `⚠️ missing_title (${node.id})`
			});
		}
	};
	for (const node of metadata.settings as FeatureSettingNode<F>[]) {
		walk(node, "");
	}
	return results;
}

/** The label exactly as emitted in the item line, including the customCSS code fallback. */
function getTitleCasedLabel(feature: FeatureData): string {
	const isCustomCssCode = feature.id === "customCSS" && feature.settingId === "code";
	const label = isCustomCssCode && feature.missingLabel ? "CSS Code" : feature.label;
	return toTitleCase(label).replace(/\(d B\)/g, "(dB)");
}

function renderFeatureList(metadata: FeatureMetadata<FeatureKeys>[], t: TFunction): string {
	const allFeatures: FeatureData[] = [];
	for (const feature of metadata) {
		const extracted = extractSettings(feature, t);
		allFeatures.push(...extracted);
	}

	const seen = new Set<string>();
	const deduped: FeatureData[] = [];
	for (const f of allFeatures) {
		const key = `${f.id}-${f.settingId}`;
		if (!seen.has(key)) {
			seen.add(key);
			deduped.push(f);
		}
	}

	const sectionMap = new Map<string, FeatureData[]>();
	for (const feature of deduped) {
		if (!sectionMap.has(feature.section)) {
			sectionMap.set(feature.section, []);
		}
		sectionMap.get(feature.section)!.push(feature);
	}

	const sortedSections = Array.from(sectionMap.keys()).sort(compareSections);

	const { length: totalFeatures } = deduped.filter((f) => f.component === "checkbox");
	let markdown = `## 🎛️ Features • ${totalFeatures} features\n\n`;
	const settingParentProblems: string[] = [];
	const emittedLabels: string[] = [];
	for (const section of sortedSections) {
		const features = sectionMap.get(section)!;
		const sortedFeatures = sortSettingsByComponent(features);
		const { length: sectionFeatureCount } = sortedFeatures.filter(
			(f) => f.component === "checkbox"
		);
		const { length: sectionSettingsCount } = sortedFeatures.filter(
			(f) => f.component !== "checkbox"
		);
		const settingsBadge = sectionSettingsCount > 0 ? ` (${sectionSettingsCount} settings)` : "";
		const sectionTitle =
			sectionFeatureCount > 1
				? `${toTitleCase(section)} • ${sectionFeatureCount} features${settingsBadge}`
				: toTitleCase(section);
		markdown += `<details>\n<summary>${sectionTitle}</summary>\n`;

		// Emit each setting's owning feature for downstream README parsers.
		// The owner is the checkbox item in this section with the same metadata id. A metadata can carry
		// several checkboxes (sub-toggles after the primary enable toggle in its settings tree), so the
		// first checkbox emitted for an id is the owner; later same-id checkboxes are its sub-toggles.
		// When no same-id checkbox exists, fail the render instead of guessing a label.
		const checkboxLabelById = new Map<string, string>();
		for (const feature of sortedFeatures) {
			if (feature.component !== "checkbox" || checkboxLabelById.has(feature.id)) continue;
			checkboxLabelById.set(feature.id, getTitleCasedLabel(feature));
		}
		const settingParents: Record<string, string> = {};
		for (const feature of sortedFeatures) {
			if (feature.component === "checkbox") continue;
			const settingLabel = getTitleCasedLabel(feature);
			const ownerLabel = checkboxLabelById.get(feature.id);
			if (ownerLabel === undefined) {
				settingParentProblems.push(
					`no checkbox with id "${feature.id}" in section "${section}" for setting "${settingLabel}" (${feature.settingId})`
				);
				continue;
			}
			if (settingLabel in settingParents && settingParents[settingLabel] !== ownerLabel) {
				settingParentProblems.push(
					`duplicate setting label "${settingLabel}" in section "${section}" with owners "${settingParents[settingLabel]}" vs "${ownerLabel}"`
				);
				continue;
			}
			settingParents[settingLabel] = ownerLabel;
		}
		const settingParentsJson = JSON.stringify(settingParents);
		if (settingParentsJson.includes("} -->")) {
			settingParentProblems.push(
				`setting-parents JSON in section "${section}" contains "} -->" and would break comment parsing: ${settingParentsJson}`
			);
		}
		if (Object.keys(settingParents).length > 0) {
			markdown += `<!-- setting-parents: ${settingParentsJson} -->\n`;
		}
		markdown += "\n";

		for (const feature of sortedFeatures) {
			const isCustomCssCode = feature.id === "customCSS" && feature.settingId === "code";
			const title =
				isCustomCssCode && feature.missingTitle ? "Custom CSS code input" : feature.title;
			const missingLabel = isCustomCssCode ? false : feature.missingLabel;
			const missingTitle = isCustomCssCode ? false : feature.missingTitle;
			const flags = [
				missingLabel ? "missing_label" : "",
				missingTitle ? "missing_title" : ""
			].filter(Boolean);
			const debug = flags.length ? ` ⚠️ [${flags.join(", ")}]` : "";
			const titleCasedLabel = getTitleCasedLabel(feature);
			emittedLabels.push(titleCasedLabel);
			let line = `- **${titleCasedLabel}**: ${title}${debug}`;
			if (feature.component === "select" && feature.options && feature.options.length > 0) {
				line += `\n  - Options: ${feature.options.join(", ")}`;
			}
			markdown += `${line}\n`;
		}
		markdown += "</details>\n\n";
	}
	if (settingParentProblems.length > 0) {
		throw new Error(
			`Cannot derive setting parents for README feature list:\n${settingParentProblems.join("\n")}`
		);
	}
	// The website keys pages and demo media by slugified item name and silently
	// suffixes collisions with -2, which strands recorded clips on the wrong
	// page. Fail the render (and therefore build and lint:readme) instead.
	const labelsBySlug = new Map<string, string[]>();
	for (const label of emittedLabels) {
		const slug = slugifyForWebsite(label);
		labelsBySlug.set(slug, [...(labelsBySlug.get(slug) ?? []), label]);
	}
	const slugProblems = [...labelsBySlug.entries()]
		.filter(([, labels]) => labels.length > 1)
		.map(
			([slug, labels]) =>
				`duplicate README slug "${slug}" for items ${labels.map((label) => `"${label}"`).join(", ")}`
		);
	if (slugProblems.length > 0) {
		throw new Error(
			`Duplicate slugs in README feature list (the website would silently suffix them with -2):\n${slugProblems.join("\n")}\nRename one label in public/locales/en-US.json.`
		);
	}
	return markdown;
}

/** Builds the README as it should be. Returns null when the README or the markers are missing. */
async function renderReadme(): Promise<Nullable<RenderedReadme>> {
	const readmePath = resolve(process.cwd(), "README.md");
	const localesPath = resolve(process.cwd(), "public/locales/en-US.json");
	if (!existsSync(readmePath) || !existsSync(localesPath)) {
		terminalColorLog("updateReadmeFeatures: missing README or locales", "warning");
		return null;
	}
	const readmeContent = readFileSync(readmePath, "utf-8");
	const startIndex = readmeContent.indexOf(startMarker);
	const endIndex = readmeContent.indexOf(endMarker);
	if (startIndex === -1 || endIndex === -1) {
		terminalColorLog("updateReadmeFeatures: markers not found", "warning");
		return null;
	}

	const translations = JSON.parse(readFileSync(localesPath, "utf-8")) as TranslationRoot;
	const t = createT(translations);
	const metadata = (await loadFeatureMetadata()).flatMap(({ metadata }) =>
		metadata ? [metadata] : []
	);
	const markdown = renderFeatureList(metadata, t);

	const insertionStart = startIndex + startMarker.length;
	const next =
		readmeContent.substring(0, insertionStart) +
		"\n\n" +
		markdown +
		readmeContent.substring(endIndex);
	return { current: readmeContent, next, path: readmePath };
}

function sectionFallback(section: string): string {
	return section && section.length > 0 ? section : "miscellaneous";
}

/**
 * Mirrors the website generator's slugify (`generate-features.mjs`): the site
 * keys demo media by this slug and dedupes collisions with a `-2` suffix.
 */
function slugifyForWebsite(name: string): string {
	return (
		name
			.normalize("NFKD")
			.replace(/[̀-ͯ]/g, "")
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "") || "feature"
	);
}

function sortSettingsByComponent(entries: FeatureData[]): FeatureData[] {
	const byComponent: Record<string, FeatureData[]> = {};
	for (const entry of entries) {
		const component = entry.component ?? "other";
		if (!byComponent[component]) {
			byComponent[component] = [];
		}
		byComponent[component].push(entry);
	}
	const result: FeatureData[] = [];
	for (const component of Object.keys(byComponent)) {
		result.push(...byComponent[component]);
	}
	return result;
}

function toTitleCase(str: string): string {
	return str.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/(?:^|\s)[a-z]/g, (c) => c.toUpperCase());
}
