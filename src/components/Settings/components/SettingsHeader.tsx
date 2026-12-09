import { MdOutlineOpenInNew } from "react-icons/md";

import DonateCta from "@/src/components/Settings/components/DonateCta";
import SettingSearch from "@/src/components/Settings/components/SettingSearch";
import { useSettings } from "@/src/components/Settings/Settings";

export default function SettingHeader() {
	const {
		i18nInstance: { t }
	} = useSettings();
	return (
		<div
			className="sticky left-0 top-0 z-30 flex flex-col justify-between gap-1 bg-[#f5f5f5] dark:bg-[#181a1b]"
			data-sticky-edge="top"
		>
			<h1
				className="flex content-center items-center gap-3 text-xl font-bold sm:text-2xl md:text-3xl"
				dir={"ltr"}
			>
				<img
					alt={t((tr) => tr.pages.options.extras.iconAlt)}
					className="size-16"
					src="/icons/icon_128.png"
				/>
				YouTube Enhancer
				<small className="light text-xs sm:text-sm md:text-base">
					v{chrome.runtime.getManifest().version}
				</small>
			</h1>
			<a
				className="mx-auto flex w-fit items-center gap-1 whitespace-nowrap text-xs sm:text-sm md:text-base"
				href="https://yt-enhancer.dev"
				rel="noreferrer"
				target="_blank"
			>
				yt-enhancer.dev
				<MdOutlineOpenInNew aria-hidden size={14} />
			</a>
			<DonateCta />
			<SettingSearch />
		</div>
	);
}
