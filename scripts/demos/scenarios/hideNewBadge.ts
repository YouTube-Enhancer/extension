import { hideFeatureSelectors } from "@/src/features/__tests__/__generated__/hideFeatureSelectors";
import {
	expectBodyWithClass,
	expectElementsHidden,
	expectElementsNotHidden
} from "@/src/utils/_tests/assertions";
import { disableFeature, enableFeature } from "@/src/utils/_tests/features";
import { ensureNewBadgeSubject } from "@/src/utils/_tests/newBadge";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";
import { moveToViewportCenter } from "../viewport";

const {
	hideNewBadge: { bodyClass, selectors }
} = hideFeatureSelectors;

/**
 * Hide New badge: the badge is content, not structure, so the shared
 * subject helper stages one before the feature is ever enabled (a real
 * badge when the load carries one, a graft otherwise, exactly like the
 * spec). Two-sided gate: the badge is proven on camera before the enable
 * and proven gone after it, with requireMatch keeping the hide from
 * passing vacuously on a sidebar with no badge.
 */
export const hideNewBadge: FeatureDemo<"hideNewBadge"> = {
	base: {
		caption: "Hide the New badge on recommended videos",
		id: "hideNewBadge",
		pageType: "watch",
		run: async (page) => {
			// Pinned off so the before-state below is really the feature's absence.
			await disableFeature(page, "hideNewBadge.enabled");
			await ensureNewBadgeSubject(page);
			// Control gate: a badge really is on screen now, so the hide means something.
			await expectElementsNotHidden(page, selectors, { mode: "any", requireMatch: true });
			await showCaption(page, "A New badge marks this recommended video");
			await moveToViewportCenter(page);
			await page.waitForTimeout(2000);

			// The enable is the visible change; narration rides through it.
			await enableFeature(page, "hideNewBadge.enabled");
			await expectBodyWithClass(page, bodyClass, { timeout: 15000 });
			// The spec's hiding assertion: every matched badge, none left visible.
			await expectElementsHidden(page, selectors, { mode: "all", requireMatch: true });

			await showCaption(page, "The related list has no New badge");
			await page.waitForTimeout(2400);
			await hideCaption(page);

			// Final gate: the badge must still be hidden; a feature that
			// never applied leaves it visible and fails here.
			await expectElementsHidden(page, selectors, { mode: "all", requireMatch: true });
		},
		siteKey: "hide-new-badge"
	},
	featureId: "hideNewBadge"
};
