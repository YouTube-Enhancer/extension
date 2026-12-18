import type { BrowserContext, Page } from "@playwright/test";

import { test as base } from "@playwright/test";
import { rm } from "fs/promises";

import { stopErrorWatcher } from "@/src/utils/_tests/errorWatcher";
import { ensureSponsorBlock } from "@/src/utils/_tests/sponsorBlock";

import { createExtensionContext, getExtensionOrigin, getPrimaryPage } from "./context";
import {
	attachWorkerCoverage,
	COVERAGE_DIR,
	recordExtraPages,
	recordNavigations,
	saveCoverage,
	startCoverage
} from "./coverage";
import { assertNoExtensionErrors, watchContextExtensionErrors } from "./errors";

export { watchExtensionErrors } from "./errors";
export * from "./lifecycle";

type ContextOptions = {
	ignoreExtensionErrors: boolean;
	label: string;
	sponsorBlock: boolean;
	titlePath: string;
	trackExtraPages: boolean;
};

type Fixtures = {
	context: BrowserContext;
	page: Page;
	/**
	 * Load SponsorBlock alongside our extension. Test-scoped so `test.use({ sponsorBlock: true })`
	 * reaches one describe only: worker scope would leave it loaded for every later test in the same
	 * worker, changing YouTube's DOM under assertions that never asked for it.
	 */
	sponsorBlock: boolean;
};

type OptionsFixtures = Fixtures & {
	extensionId: string;
};

/**
 * The shared half of both context fixtures: launch the extension context, hand it to the test,
 * then tear down open pages, coverage, the context, and its temp profile in one order. The caller
 * decides whether pages the test opens itself get recorded: the page fixture tracks them here,
 * while the options fixture records its options page inline in its own page fixture. Every test
 * also gets an always-on extension-error collector whose teardown assertion fails the test
 * unless it declares test.use({ ignoreExtensionErrors: true }).
 */
async function useExtensionContext(
	browserName: string,
	options: ContextOptions,
	use: (context: BrowserContext) => Promise<void>
): Promise<void> {
	// Resolved before launch: extensions reach the browser as command-line arguments, so the
	// directory has to exist by the time the context is created.
	const extraExtensions = options.sponsorBlock ? [await ensureSponsorBlock()] : [];
	const { context, userDataDir } = await createExtensionContext(browserName, { extraExtensions });
	const closeExtraPages = options.trackExtraPages
		? recordExtraPages(context, options.label)
		: async () => {};
	const flushWorker = attachWorkerCoverage(context, options.label);
	const extensionErrors = watchContextExtensionErrors(context);
	try {
		await use(context);
	} finally {
		await closeExtraPages();
		await flushWorker();
		await context.close();
		await rm(userDataDir, { force: true, recursive: true });
		if (!options.ignoreExtensionErrors) assertNoExtensionErrors(extensionErrors, options.titlePath);
	}
}

export const test = base.extend<Fixtures, { ignoreExtensionErrors: boolean }>({
	context: async ({ browserName, ignoreExtensionErrors, sponsorBlock }, use, testInfo) => {
		await useExtensionContext(
			browserName,
			{
				ignoreExtensionErrors,
				label: `${testInfo.testId}-${testInfo.retry}`,
				sponsorBlock,
				titlePath: testInfo.titlePath.join(" > "),
				trackExtraPages: true
			},
			use
		);
	},
	ignoreExtensionErrors: [false, { option: true, scope: "worker" }],
	page: async ({ context }, use, testInfo) => {
		const page = await getPrimaryPage(context);
		await startCoverage(page);
		recordNavigations(page);
		await use(page);
		await saveCoverage(page, `${testInfo.testId}-${testInfo.retry}`);
		stopErrorWatcher(page);
	},
	sponsorBlock: [false, { option: true }]
});

export const optionsTest = base.extend<OptionsFixtures, { ignoreExtensionErrors: boolean }>({
	context: async ({ browserName, ignoreExtensionErrors }, use, testInfo) => {
		await useExtensionContext(
			browserName,
			{
				ignoreExtensionErrors,
				label: `${testInfo.testId}-${testInfo.retry}`,
				sponsorBlock: false,
				titlePath: testInfo.titlePath.join(" > "),
				trackExtraPages: false
			},
			use
		);
	},
	ignoreExtensionErrors: [false, { option: true, scope: "worker" }],

	page: async ({ context }, use, testInfo) => {
		const origin = await getExtensionOrigin(context);

		// Check if extension already has a options page tab open (from onInstalled handler)
		const existingOptionsPage = context.pages().find((p) => {
			const url = p.url();
			return url && url.startsWith(origin) && url.includes("/src/pages/options/index.html");
		});

		if (existingOptionsPage) {
			await existingOptionsPage.waitForLoadState("domcontentloaded");
			await startCoverage(existingOptionsPage);
			recordNavigations(existingOptionsPage);
			// The page rendered before recording began; a reload under coverage puts its start-up on the record.
			if (COVERAGE_DIR) await existingOptionsPage.reload({ waitUntil: "domcontentloaded" });
			await use(existingOptionsPage);
			await saveCoverage(existingOptionsPage, `${testInfo.testId}-${testInfo.retry}`);
			stopErrorWatcher(existingOptionsPage);
			return;
		}

		const page = await context.newPage();
		await startCoverage(page);
		recordNavigations(page);
		await page.goto(`${origin}/src/pages/options/index.html`, { waitUntil: "domcontentloaded" });
		await use(page);
		await saveCoverage(page, `${testInfo.testId}-${testInfo.retry}`);
		stopErrorWatcher(page);
	},
	// Declared so OptionsFixtures satisfies Fixtures; the options page never needs SponsorBlock.
	sponsorBlock: [false, { option: true }]
});

export const { describe, expect } = test;
