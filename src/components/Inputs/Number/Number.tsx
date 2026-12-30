import type { ClassValue } from "clsx";
import type { ChangeEvent } from "react";

import React, { useEffect, useId, useRef, useState } from "react";

import type { Nullable } from "@/src/types";

import { useSettings } from "@/src/components/Settings/Settings";
import useDebounceFn from "@/src/hooks/useDebounce";
import { cn } from "@/src/utils/style";

import Arrow from "./Arrow";
import "./Number.css";
export type NumberInputProps = {
	className?: string;
	disabled: boolean;
	label: string;
	max?: number;
	min?: number;
	onChange: (event: ChangeEvent<HTMLInputElement>) => void;
	step?: number;
	value: number;
};

const NumberInput: React.FC<NumberInputProps> = ({
	className,
	disabled,
	label,
	max = undefined,
	min = 0,
	onChange,
	step = 1,
	value
}) => {
	const inputElement = useRef<Nullable<HTMLInputElement>>(null);
	const inputDiv = useRef<Nullable<HTMLDivElement>>(null);
	const id = useId();
	const {
		direction,
		i18nInstance: { t }
	} = useSettings();
	const [localValue, setLocalValue] = useState<string>(() => value.toString());
	const [focused, setFocused] = useState(false);
	// While focused the input owns its text: syncing the committed prop over it would eat
	// intermediate states like "0." (a trailing decimal point is not a valid number value,
	// so type="text" sanitizes it away entirely). The prop syncs back on blur.
	useEffect(() => {
		if (!focused) setLocalValue(value.toString());
	}, [value, focused]);
	const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
		setLocalValue(e.currentTarget.value);
		debouncedChange(e.currentTarget.value);
	};
	const clamp = (parsed: number): number => {
		let next = parsed;
		if (min !== undefined && next < min) next = min;
		if (max !== undefined && next > max) next = max;
		return next;
	};
	const updateNumber = (action: "down" | "up") => {
		const base = parseFloat(localValue);
		const next = clamp((Number.isNaN(base) ? value : base) + (action === "up" ? step : -step));
		setLocalValue(next.toString());
		debouncedChange(next.toString());
	};
	const handleChange = (value: string) => {
		const parsed = parseFloat(value);
		if (Number.isNaN(parsed)) return;
		onChange({
			currentTarget: { value: clamp(parsed).toString() }
		} as ChangeEvent<HTMLInputElement>);
	};
	const handleBlur = () => {
		setFocused(false);
		handleChange(localValue);
		const parsed = parseFloat(localValue);
		setLocalValue(Number.isNaN(parsed) ? value.toString() : clamp(parsed).toString());
	};
	const debouncedChange = useDebounceFn(handleChange, 300);
	const disabledButtonClasses = {
		"!text-[#4b5563]": disabled,
		"cursor-not-allowed": disabled,
		"cursor-pointer": !disabled,
		"dark:!text-[#4b5563]": disabled
	} satisfies ClassValue;
	const buttonClasses =
		"flex h-1/2 w-full cursor-default justify-center p-1 items-center text-black hover:bg-[rgba(24,26,27,0.5)] dark:bg-[#23272a] dark:text-white transition-colors duration-100 ease-linear" satisfies ClassValue;
	return (
		<div
			className={cn("relative flex flex-row items-baseline justify-between gap-4", className)}
			ref={inputDiv}
		>
			<label className="mb-1" htmlFor={id}>
				{label}
			</label>
			<div className="flex flex-col">
				<div className="relative flex flex-row">
					<input
						className={cn(
							"flex h-10 w-40 items-center justify-between rounded-md border border-gray-300 bg-white p-2 text-black focus:outline-none dark:multi-['border-gray-700;bg-[#23272a];text-white']",
							disabledButtonClasses
						)}
						disabled={disabled}
						id={id}
						inputMode="decimal"
						onBlur={handleBlur}
						onChange={onInputChange}
						onFocus={() => setFocused(true)}
						ref={inputElement}
						style={{
							borderBottomLeftRadius: "0.375rem",
							borderTopLeftRadius: "0.375rem"
						}}
						type="number"
						value={localValue}
					></input>
					<div
						className={cn("absolute bottom-px flex h-[38px] flex-col", {
							"left-[1px]": direction === "rtl",
							"right-[1px]": direction === "ltr"
						})}
					>
						<button
							aria-label={t((tr) => tr.pages.options.extras.numberInput.stepUp)}
							className={cn(buttonClasses, disabledButtonClasses)}
							disabled={disabled}
							onClick={() => updateNumber("up")}
							style={{
								borderTopRightRadius: "0.375rem"
							}}
							type="button"
						>
							<Arrow rotation="up" />
						</button>
						<button
							aria-label={t((tr) => tr.pages.options.extras.numberInput.stepDown)}
							className={cn(buttonClasses, disabledButtonClasses)}
							disabled={disabled}
							onClick={() => updateNumber("down")}
							style={{
								borderBottomRightRadius: "0.375rem"
							}}
							type="button"
						>
							<Arrow rotation="down" />
						</button>
					</div>
				</div>
			</div>
		</div>
	);
};

export default NumberInput;
