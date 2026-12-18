/**
 * CLI for the SponsorBlock test dependency: `pnpm sponsorblock:fetch`.
 * The logic lives in src/utils/_tests/sponsorBlock.ts so specs can call it directly.
 */
import { ensureSponsorBlock, SPONSORBLOCK_VERSION } from "@/src/utils/_tests/sponsorBlock";

ensureSponsorBlock()
	.then((dir) => console.log(`SponsorBlock ${SPONSORBLOCK_VERSION} ready at ${dir}`))
	.catch((error: unknown) => {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	});
