import type { SettingActionId } from "@/src/features/_registry/types";

import { settingActionHandlers } from "@/src/components/Settings/settingActions";
import { useSettings } from "@/src/components/Settings/Settings";
import { useNotifications } from "@/src/hooks";
import useSettingsFilter from "@/src/hooks/useSettingsFilter";
import { textMatcher } from "@/src/utils/string/fuzzy";

type SettingActionProps = {
	action: SettingActionId;
	featureId: string;
	label: string;
	title: string;
};

export default function SettingAction({ action, featureId, label, title }: SettingActionProps) {
	const { i18nInstance } = useSettings();
	const { t } = i18nInstance;
	const { addNotification } = useNotifications();
	const { filter } = useSettingsFilter();
	const matchesText = textMatcher(filter);
	const shouldActionBeVisible =
		filter === "" ||
		matchesText(featureId) ||
		[title, label].some((text) => matchesText(text ?? ""));
	if (!shouldActionBeVisible) return null;
	return (
		<div className="mx-2 mb-1" title={title}>
			<input
				className="danger p-2 text-sm dark:hover:bg-[rgba(24,26,27,0.5)]"
				id={`${action}_button`}
				onClick={() => {
					void settingActionHandlers[action]({ addNotification, t });
				}}
				title={title}
				type="button"
				value={label}
			/>
		</div>
	);
}
