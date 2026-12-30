import type { ChangeEvent } from "react";

import React, { useEffect, useId, useRef, useState } from "react";

import type { Nullable } from "@/src/types";

import useDebounceFn from "@/src/hooks/useDebounce";
import { cn } from "@/src/utils/style";

export type TextInputProps = {
	className?: string;
	disabled: boolean;
	/** Shown in red under the input while `isValid` rejects the current value. */
	error?: string;
	/** Shown under the input whether or not the value is valid. */
	hint?: string;
	input_type: "password" | "text";
	/** Pure predicate over the typed value; a false result surfaces `error`. */
	isValid?: (value: string) => boolean;
	label: string;
	onChange: (event: ChangeEvent<HTMLInputElement>) => void;
	title: string;
	value: string;
};

// Ionicons (MIT) eye glyphs inlined from the react-icons io pack so the
// options/popup bundle no longer ships the whole Ionicons pack for two icons.
type EyeIconProps = { size: number };

const EyeIcon = ({ size }: EyeIconProps) => (
	<svg
		fill="currentColor"
		height={size}
		stroke="currentColor"
		strokeWidth="0"
		viewBox="0 0 512 512"
		width={size}
		xmlns="http://www.w3.org/2000/svg"
	>
		<path d="M256 105c-101.8 0-188.4 62.4-224 151 35.6 88.6 122.2 151 224 151s188.4-62.4 224-151c-35.6-88.6-122.2-151-224-151zm0 251.7c-56 0-101.8-45.3-101.8-100.7S200 155.3 256 155.3 357.8 200.6 357.8 256 312 356.7 256 356.7zm0-161.1c-33.6 0-61.1 27.2-61.1 60.4s27.5 60.4 61.1 60.4 61.1-27.2 61.1-60.4-27.5-60.4-61.1-60.4z" />
	</svg>
);

const EyeOffIcon = ({ size }: EyeIconProps) => (
	<svg
		fill="currentColor"
		height={size}
		stroke="currentColor"
		strokeWidth="0"
		viewBox="0 0 512 512"
		width={size}
		xmlns="http://www.w3.org/2000/svg"
	>
		<path d="M256.1 144.8c56.2 0 101.9 45.3 101.9 101.1 0 13.1-2.6 25.5-7.3 37l59.5 59c30.8-25.5 55-58.4 69.9-96-35.3-88.7-122.3-151.6-224.2-151.6-28.5 0-55.8 5.1-81.1 14.1l44 43.7c11.6-4.6 24.1-7.3 37.3-7.3zM52.4 89.7l46.5 46.1 9.4 9.3c-33.9 26-60.4 60.8-76.3 100.8 35.2 88.7 122.2 151.6 224.1 151.6 31.6 0 61.7-6.1 89.2-17l8.6 8.5 59.7 59 25.9-25.7L78.2 64 52.4 89.7zM165 201.4l31.6 31.3c-1 4.2-1.6 8.7-1.6 13.1 0 33.5 27.3 60.6 61.1 60.6 4.5 0 9-.6 13.2-1.6l31.6 31.3c-13.6 6.7-28.7 10.7-44.8 10.7-56.2 0-101.9-45.3-101.9-101.1 0-15.8 4.1-30.7 10.8-44.3zm87.8-15.7l64.2 63.7.4-3.2c0-33.5-27.3-60.6-61.1-60.6l-3.5.1z" />
	</svg>
);

const TextInput: React.FC<TextInputProps> = ({
	className,
	disabled,
	error,
	hint,
	input_type,
	isValid,
	label,
	onChange,
	title,
	value
}) => {
	const [showPassword, setShowPassword] = useState(false);
	const inputRef = useRef<Nullable<HTMLInputElement>>(null);
	const id = useId();
	const [localValue, setLocalValue] = useState(value);
	// Values this input has saved that may still come back as `value`, oldest first. Saves are
	// debounced, so a pause mid-typing (a busy page is enough) saves a partial value whose echo can
	// arrive after more has been typed. Any of them coming back is this input's own write and is
	// ignored, along with the older ones: adopting it would throw away the text typed since.
	// Anything else is an external change (reset, import, another settings surface) and does
	// replace what is shown.
	const pendingSaves = useRef<string[]>([]);
	useEffect(() => {
		const echoed = pendingSaves.current.indexOf(value);
		if (echoed !== -1) {
			pendingSaves.current = pendingSaves.current.slice(echoed + 1);
			return;
		}
		setLocalValue(value);
	}, [value]);
	const debouncedOnChange = useDebounceFn((event: ChangeEvent<HTMLInputElement>) => {
		pendingSaves.current.push(event.currentTarget.value);
		onChange(event);
	}, 300);
	const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
		const { currentTarget: input } = event;
		const { selectionEnd = 0, selectionStart = 0 } = input;
		setLocalValue(input.value);
		debouncedOnChange({
			...event,
			currentTarget: { ...input, value: input.value },
			target: { ...input, value: input.value }
		});
		// Restore cursor position after re-render
		requestAnimationFrame(() => {
			const { current: el } = inputRef;
			if (!el) return;
			if (document.activeElement === el) {
				el.setSelectionRange(selectionStart, selectionEnd);
			}
		});
	};
	const disabledInputClasses = {
		"dark:!text-[#4b5563] !text-[#4b5563] cursor-not-allowed": disabled
	};
	const resolvedType = input_type === "password" && showPassword ? "text" : input_type;
	// Validity follows the text on screen, not the last debounced save, so the
	// error appears as soon as the value turns invalid (and clears just as fast).
	const showError =
		!disabled && error !== undefined && isValid !== undefined && !isValid(localValue);
	return (
		<div
			aria-valuetext={localValue}
			className={cn("relative flex flex-col", className)}
			title={title}
		>
			<div className="relative flex flex-row items-center justify-between gap-4">
				<label htmlFor={id}>{label}</label>
				<div className="flex flex-col">
					<div
						className="flex w-40 items-center justify-between rounded-md border border-gray-300 bg-white p-2 text-black dark:multi-['border-gray-700;bg-[#23272a];text-white']"
						onClick={() => inputRef.current?.focus()}
						onKeyDown={(e) => {
							// Keys typed inside the input bubble up here too; only react to keys pressed
							// on the wrapper itself, otherwise Space would be swallowed and font names
							// such as `Times New Roman` could never be typed.
							if (e.target !== e.currentTarget) return;
							if (e.key === "Enter" || e.key === " ") {
								e.preventDefault();
								inputRef.current?.focus();
							}
						}}
						role="button"
						tabIndex={0}
					>
						{input_type === "password" && (
							<button
								className={cn(
									"text-black hover:text-black dark:text-white dark:hover:text-white",
									disabledInputClasses
								)}
								disabled={disabled}
								onClick={(e) => {
									e.stopPropagation();
									setShowPassword((prev) => !prev);
								}}
								type="button"
							>
								{showPassword ? <EyeIcon size={18} /> : <EyeOffIcon size={18} />}
							</button>
						)}
						<input
							aria-invalid={showError}
							className={cn(
								"!m-0 h-fit w-[118px] bg-transparent !p-0 !text-sm focus:outline-none",
								disabledInputClasses
							)}
							disabled={disabled}
							id={id}
							onChange={handleInputChange}
							ref={inputRef}
							type={resolvedType}
							value={localValue}
						/>
					</div>
				</div>
			</div>
			{showError && (
				<span className="mt-1 cursor-default whitespace-normal break-words text-xs leading-tight text-red-500">
					{error}
				</span>
			)}
			{hint !== undefined && (
				<span className="mt-1 cursor-default whitespace-normal break-words text-xs leading-tight text-gray-500 dark:text-gray-300">
					{hint}
				</span>
			)}
		</div>
	);
};

export default TextInput;
