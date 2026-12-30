import type { ChangeEvent } from "react";

import { useEffect, useState } from "react";
import browser from "webextension-polyfill";

import type { Nullable } from "@/src/types";
import type { PendingCustomCssApply } from "@/src/utils/customCssApply";

import { CSSEditor } from "@/src/components/Inputs/CSSEditor";
import { useSettings } from "@/src/components/Settings/Settings";
import {
	parsePendingCustomCssApply,
	PENDING_CUSTOM_CSS_APPLY_KEY
} from "@/src/utils/customCssApply";

/**
 * Shows a snippet the website handed to the extension for review, rendered in the read-only CSS
 * editor (syntax highlighting, validation problems, expandable) rather than a plain `<pre>`.
 * Nothing is written to settings until the user clicks Use, which goes through the same
 * `setValueOption` path a user edit in the CSS editor takes (the editor auto-saves on change, so
 * that path is the commit); Discard changes nothing. The pending value is cleared either way, and
 * silently when it is stale or malformed. Enabling Custom CSS itself stays a separate step.
 */
export default function PendingCustomCssBanner() {
	const { i18nInstance, setValueOption } = useSettings();
	const { t } = i18nInstance;
	const [pending, setPending] = useState<Nullable<PendingCustomCssApply>>(null);
	useEffect(() => {
		let cancelled = false;
		void (async () => {
			try {
				const stored = await browser.storage.local.get(PENDING_CUSTOM_CSS_APPLY_KEY);
				const { [PENDING_CUSTOM_CSS_APPLY_KEY]: rawValue } = stored;
				if (rawValue === undefined) return;
				const parsed = parsePendingCustomCssApply(rawValue, Date.now());
				if (!parsed) {
					await browser.storage.local.remove(PENDING_CUSTOM_CSS_APPLY_KEY);
					return;
				}
				if (!cancelled) setPending(parsed);
			} catch {
				// Storage unavailable: show no banner rather than failing the options page.
			}
		})();
		return () => {
			cancelled = true;
		};
	}, []);
	if (!pending) return null;
	const clearPending = async (): Promise<void> => {
		setPending(null);
		try {
			await browser.storage.local.remove(PENDING_CUSTOM_CSS_APPLY_KEY);
		} catch {
			// Already hidden; a failed clear only leaves a stale value the freshness check drops.
		}
	};
	const handleUse = (): void => {
		const event = { currentTarget: { value: pending.code } } as ChangeEvent<HTMLInputElement>;
		setValueOption("customCSS.code")(event);
		void clearPending();
	};
	const handleDiscard = (): void => {
		void clearPending();
	};
	const buttonClassName =
		"rounded-md bg-[rgba(43,43,43,1)] p-2 text-sm sm:text-base md:text-lg dark:hover:bg-[rgba(43,43,43,0.5)]";
	return (
		<div className="m-2 rounded-md border border-gray-400 p-3">
			<p className="font-semibold">
				{t((translations) => translations.pages.options.extras.pendingCustomCssApply.title)}
			</p>
			<p>
				{t((translations) => translations.pages.options.extras.pendingCustomCssApply.description)}
			</p>
			<div className="my-2">
				<CSSEditor
					disabled={false}
					height={240}
					onChange={() => undefined}
					readOnly
					t={t}
					value={pending.code}
				/>
			</div>
			<div className="flex gap-2">
				<input
					className={buttonClassName}
					onClick={handleUse}
					type="button"
					value={t((translations) => translations.pages.options.extras.pendingCustomCssApply.use)}
				/>
				<input
					className={buttonClassName}
					onClick={handleDiscard}
					type="button"
					value={t(
						(translations) => translations.pages.options.extras.pendingCustomCssApply.discard
					)}
				/>
			</div>
		</div>
	);
}
