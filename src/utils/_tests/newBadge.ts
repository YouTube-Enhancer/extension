import type { Page } from "@playwright/test";

import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import { expect } from "@/tests/harness";

const {
	hideNewBadge: { selectors }
} = hideFeatureSelectors;

const [badgeTarget] = selectors;
// A live probe of the fixture watch page found this element carrying aria-label="New" inside the related
// list (four of them), so it is the subject the hide selector targets. The graft below builds its own
// copy when the page has none, and derives both tag names from the generated selector instead of
// restating YouTube's class names here.
const BADGE_MARKER = "yt-thumbnail-overlay-badge-view-model";
const badgeIndex = badgeTarget.lastIndexOf(BADGE_MARKER);
if (badgeIndex === -1) {
	throw new Error(
		`the hide target no longer contains ${BADGE_MARKER}; update the subject graft in src/utils/_tests/newBadge.ts`
	);
}
const badgeHost = badgeTarget.slice(0, badgeIndex).trim();
const badgeLeaf = badgeTarget.slice(badgeIndex);

/**
 * The badge is content, not structure: not every related video carries it, so a load is not guaranteed to
 * provide one. Prefer a real occurrence; when none exists, graft a badge onto an existing related thumbnail
 * so control/effect/restore all have a subject that can actually fail.
 *
 * Shared by hideNewBadge's spec and its demo scenario, so both stage the same subject.
 */
export async function ensureNewBadgeSubject(page: Page): Promise<void> {
	const badge = page.locator(badgeTarget);
	try {
		await expect(badge.first()).toBeAttached({ timeout: 8000 });
		return;
	} catch {
		// No badge on this load; the graft is the fallback subject.
	}
	// The graft host is a real related thumbnail (`... a yt-thumbnail-view-model`), present on any populated list.
	await expect(page.locator(badgeHost)).not.toHaveCount(0, { timeout: 20000 });
	await page.evaluate(
		({ badgeHost: hostSelector, badgeLeaf: leafSelector }) => {
			const host = document.querySelector(hostSelector);
			if (!host) throw new Error(`no graft host for ${hostSelector}`);
			const overlay = document.createElement(leafSelector.split(/[:\s\[]/)[0]);
			const innerTag = leafSelector.match(/:has\(\s*([a-z0-9-]+)/i);
			overlay.appendChild(document.createElement(innerTag?.[1] ?? "span"));
			host.appendChild(overlay);
		},
		{ badgeHost, badgeLeaf }
	);
	await expect(badge.first()).toBeAttached({ timeout: 5000 });
}
