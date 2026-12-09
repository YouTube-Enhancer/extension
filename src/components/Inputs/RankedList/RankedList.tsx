import React, { useId, useRef } from "react";

import Arrow from "@/src/components/Inputs/Number/Arrow";
import { useComponentVisible, useMenuPlacement } from "@/src/hooks";
import { parseLineList, serializeLineList } from "@/src/utils/string";
import { cn } from "@/src/utils/style";

export type RankedListOption = { label: string; value: string };
export type RankedListProps = {
	/** Shown on the picker that adds an option, such as "Add language…". */
	addLabel: string;
	className?: string;
	disabled?: boolean;
	label: string;
	moveDownLabel: string;
	moveUpLabel: string;
	onChange: (value: string) => void;
	options: RankedListOption[];
	removeLabel: string;
	title?: string;
	/** The chosen option values, highest rank first, one per line. */
	value: string;
};

const disabledClass = "dark:!text-[#4b5563] !text-[#4b5563] cursor-not-allowed";
const boxClass =
	"rounded-md border border-gray-300 bg-white text-black dark:multi-['border-gray-700;bg-[#23272a];text-white']";
const iconButtonClass =
	"shrink-0 cursor-pointer px-px text-black hover:text-blue-600 dark:text-white dark:hover:text-blue-400";

/**
 * An ordered list of options picked from a fixed set: each row has its rank, buttons to move it up
 * or down and one to remove it, and a picker underneath adds any option not in the list yet.
 */
const RankedList: React.FC<RankedListProps> = ({
	addLabel,
	className,
	disabled = false,
	label,
	moveDownLabel,
	moveUpLabel,
	onChange,
	options,
	removeLabel,
	title,
	value = ""
}) => {
	const labelId = useId();
	const pickerRef = useRef<HTMLDivElement>(null);
	const { isComponentVisible: isPickerOpen, setIsComponentVisible: setPickerOpen } =
		useComponentVisible<HTMLDivElement>(pickerRef, false);
	const menu = useMenuPlacement(pickerRef, isPickerOpen);
	// Unknown values (from an older option set) are dropped rather than shown as raw codes.
	const items = [...new Set(parseLineList(value))].filter((item) =>
		options.some((option) => option.value === item)
	);
	const labelOf = (item: string) => options.find((option) => option.value === item)?.label ?? item;
	const available = options.filter((option) => !items.includes(option.value));

	const commit = (next: string[]) => onChange(serializeLineList(next));
	const move = (index: number, by: -1 | 1) => {
		const next = [...items];
		[next[index], next[index + by]] = [next[index + by], next[index]];
		commit(next);
	};
	const remove = (index: number) => commit(items.filter((_, i) => i !== index));
	const add = (option: string) => {
		setPickerOpen(false);
		commit([...items, option]);
	};

	return (
		<div
			className={cn("relative flex flex-row items-start justify-between gap-4", className)}
			title={title}
		>
			<label className="mt-2.5" id={labelId}>
				{label}
			</label>
			<div aria-labelledby={labelId} className="flex w-40 flex-col gap-2" role="list">
				{items.map((item, index) => (
					<div
						className={cn("flex w-full flex-row items-center gap-0.5 p-2 text-sm", boxClass)}
						key={item}
						role="listitem"
					>
						<span className="w-3.5 shrink-0 text-gray-500 dark:text-gray-400">{index + 1}</span>
						<span
							className={cn("min-w-0 flex-1 truncate", disabled && disabledClass)}
							title={labelOf(item)}
						>
							{labelOf(item)}
						</span>
						<button
							aria-label={`${moveUpLabel}: ${labelOf(item)}`}
							className={cn(iconButtonClass, (disabled || index === 0) && disabledClass)}
							disabled={disabled || index === 0}
							onClick={() => move(index, -1)}
							title={moveUpLabel}
							type="button"
						>
							<Arrow rotation="up" />
						</button>
						<button
							aria-label={`${moveDownLabel}: ${labelOf(item)}`}
							className={cn(
								iconButtonClass,
								(disabled || index === items.length - 1) && disabledClass
							)}
							disabled={disabled || index === items.length - 1}
							onClick={() => move(index, 1)}
							title={moveDownLabel}
							type="button"
						>
							<Arrow rotation="down" />
						</button>
						<button
							aria-label={`${removeLabel}: ${labelOf(item)}`}
							className={cn(
								"shrink-0 cursor-pointer px-px text-black hover:text-red-600 dark:text-white dark:hover:text-red-500",
								disabled && disabledClass
							)}
							disabled={disabled}
							onClick={() => remove(index)}
							title={removeLabel}
							type="button"
						>
							{"✕"}
						</button>
					</div>
				))}
				{available.length > 0 && (
					// Right-aligned so the picker lines up with the settings' other controls.
					<div className="relative flex flex-col items-end" ref={pickerRef}>
						<button
							aria-expanded={isPickerOpen}
							aria-haspopup="listbox"
							className={cn(
								"flex w-40 items-center justify-between p-2 text-sm focus:outline-none",
								boxClass,
								disabled ? disabledClass : "cursor-pointer"
							)}
							disabled={disabled}
							onClick={() => setPickerOpen(!isPickerOpen)}
							type="button"
						>
							<span>{addLabel}</span>
							<Arrow rotation={isPickerOpen ? "up" : "down"} />
						</button>
						{isPickerOpen && (
							<div
								aria-label={addLabel}
								className={cn(
									"absolute right-0 z-20 w-40 overflow-y-auto overflow-x-hidden shadow-lg",
									boxClass,
									menu.side === "below" ? "top-full mt-2" : "bottom-full mb-2"
								)}
								role="listbox"
								style={{ maxHeight: menu.maxHeight }}
							>
								{available.map((option) => (
									<div
										aria-selected={false}
										aria-valuetext={option.value}
										className="cursor-pointer truncate p-2 text-sm hover:bg-gray-100 focus:outline-none dark:hover:bg-[rgba(24,26,27,0.5)]"
										key={option.value}
										onClick={() => add(option.value)}
										onKeyDown={(event) => {
											if (event.key === "Enter" || event.key === " ") {
												event.preventDefault();
												add(option.value);
											}
										}}
										role="option"
										tabIndex={0}
										title={option.label}
									>
										{option.label}
									</div>
								))}
							</div>
						)}
					</div>
				)}
			</div>
		</div>
	);
};

export default RankedList;
