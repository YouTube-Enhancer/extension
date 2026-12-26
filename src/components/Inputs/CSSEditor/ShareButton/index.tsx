import type { TFunction } from "@/src/pipeline/utils";

import { useSettings } from "@/src/components/Settings/Settings";
import { cn } from "@/src/utils/style";

type ShareButtonProps = {
	disabled: boolean;
	onShare: () => void;
	t?: TFunction;
};
const ShareButton = ({ disabled, onShare, t: tProp }: ShareButtonProps) => {
	const t = tProp ?? useSettings().i18nInstance.t;
	const buttonValue = t((translations) => translations.settings.sections.customCSS.extras.share);
	const buttonTitle = t(
		(translations) => translations.settings.sections.customCSS.extras.shareTitle
	);
	return (
		<input
			className={cn(
				"my-2 flex self-start rounded-md bg-[rgba(43,43,43,1)] p-2 text-sm sm:text-base md:text-lg dark:hover:bg-[rgba(43,43,43,0.5)]",
				{ "cursor-not-allowed opacity-50": disabled }
			)}
			disabled={disabled}
			onClick={onShare}
			title={buttonTitle}
			type="button"
			value={buttonValue}
		/>
	);
};
export default ShareButton;
