import type { CheckboxProps } from "@/src/components/Inputs/CheckBox/CheckBox";
import type { ColorPickerProps } from "@/src/components/Inputs/ColorPicker/ColorPicker";
import type { CSSEditorProps } from "@/src/components/Inputs/CSSEditor/CSSEditor";
import type { FileNameTemplateProps } from "@/src/components/Inputs/FileNameTemplate/FileNameTemplate";
import type { KeyValueListProps } from "@/src/components/Inputs/KeyValueList/KeyValueList";
import type { NumberInputProps } from "@/src/components/Inputs/Number/Number";
import type { RankedListProps } from "@/src/components/Inputs/RankedList/RankedList";
import type { SelectProps } from "@/src/components/Inputs/Select/Select";
import type { SliderProps } from "@/src/components/Inputs/Slider/Slider";
import type { StringListProps } from "@/src/components/Inputs/StringList/StringList";
import type { TextInputProps } from "@/src/components/Inputs/TextInput/TextInput";
import type { configurationId, Nullable, TSelectorFunc } from "@/src/types";

import {
	Checkbox,
	ColorPicker,
	CSSEditor,
	FileNameTemplate,
	KeyValueList,
	NumberInput,
	RankedList,
	Select,
	Slider,
	StringList,
	TextInput
} from "@/src/components/Inputs";
import { useSettings } from "@/src/components/Settings/Settings";
import useSettingsFilter from "@/src/hooks/useSettingsFilter";
import { textMatcher } from "@/src/utils/string/fuzzy";
export type parentSetting =
	| {
			type: "either" | "plural";
			value: TSelectorFunc[];
	  }
	| {
			type: "singular";
			value: TSelectorFunc;
	  }
	| {
			type: "specificOption";
			value: TSelectorFunc;
	  };
export type SettingInputProps<ID extends configurationId> = (
	| (CheckboxProps & { type: "checkbox" })
	| (ColorPickerProps & { type: "color-picker" })
	| (CSSEditorProps & { type: "css-editor" })
	| (FileNameTemplateProps & { type: "file-name-template" })
	| (KeyValueListProps & { type: "key-value-list" })
	| (NumberInputProps & { type: "number" })
	| (RankedListProps & { type: "ranked-list" })
	| (SelectProps<ID> & { type: "select" })
	| (SliderProps & { type: "slider" })
	| (StringListProps & { type: "string-list" })
	| (TextInputProps & { type: "text-input" })
) & {
	alwaysVisible?: boolean;
	disabledReason?: string;
	featureId?: string;
	label?: string;
	parentSetting: Nullable<parentSetting>;
	title?: string;
};
export default function Setting<ID extends configurationId>(settingProps: SettingInputProps<ID>) {
	const { i18nInstance } = useSettings();
	const { t } = i18nInstance;
	const { filter } = useSettingsFilter();
	const matchesText = textMatcher(filter);
	const shouldSettingBeVisible =
		settingProps.alwaysVisible ||
		filter === "" ||
		matchesText(settingProps.featureId ?? "") ||
		[settingProps.title, settingProps.label].some((text) => matchesText(text ?? ""));
	// A disabled setting with an explicit reason prints it under the control; the tooltip then keeps
	// the standard description title instead of repeating the printed text. Settings gated only by a
	// parent setting print nothing, so their tooltip names the gate instead: that text goes on the
	// wrapper and the control's own title (replaced, not removed, because the tooltip hook reads the
	// nearest titled ancestor and only follows titles being set), or the description would win.
	const disabledNote = settingProps.disabled ? settingProps.disabledReason : undefined;
	const { parentSetting } = settingProps;
	const parentReason =
		disabledNote === undefined && settingProps.disabled && parentSetting
			? parentSetting.type === "singular"
				? t((translations) => translations.pages.options.extras.optionDisabled.singular, {
						OPTION: t(parentSetting.value)
					})
				: parentSetting.type === "specificOption"
					? t(parentSetting.value)
					: t(
							(translations) =>
								translations.pages.options.extras.optionDisabled[parentSetting.type].label,
							{
								OPTIONS: parentSetting.value
									.map((option) => `'${t(option)}'`)
									.join(
										t(
											(translations) =>
												translations.pages.options.extras.optionDisabled[parentSetting.type]
													.separator
										)
									)
							}
						)
			: undefined;
	const tooltipReason = disabledNote ? undefined : parentReason;
	return shouldSettingBeVisible ? (
		<div
			className="mx-2 mb-1"
			// Focusable so a tooltip-only gate reason is reachable from the keyboard too.
			tabIndex={tooltipReason ? 0 : undefined}
			title={tooltipReason ?? settingProps.title}
		>
			<SettingInput
				{...(tooltipReason ? { ...settingProps, title: tooltipReason } : settingProps)}
			/>
			{disabledNote && (
				<span className="mt-1 block cursor-default whitespace-normal break-words text-xs leading-tight text-gray-500 dark:text-gray-300">
					{disabledNote}
				</span>
			)}
		</div>
	) : null;
}
function SettingInput<ID extends configurationId>(settingProps: SettingInputProps<ID>) {
	const { type } = settingProps;
	switch (type) {
		case "checkbox": {
			const { checked, className, disabled, label, onChange, title } = settingProps;
			return (
				<Checkbox
					checked={checked}
					className={className}
					disabled={disabled}
					label={label}
					onChange={onChange}
					title={title}
				/>
			);
		}
		case "color-picker": {
			const { className, disabled, label, onChange, title, value } = settingProps;
			return (
				<ColorPicker
					className={className}
					disabled={disabled}
					label={label}
					onChange={onChange}
					title={title}
					value={value}
				/>
			);
		}
		case "css-editor": {
			const { className, disabled, onChange, value } = settingProps;
			return (
				<CSSEditor className={className} disabled={disabled} onChange={onChange} value={value} />
			);
		}
		case "file-name-template": {
			const { className, disabled, error, hint, label, onChange, placeholdersLabel, title, value } =
				settingProps;
			return (
				<FileNameTemplate
					className={className}
					disabled={disabled}
					error={error}
					hint={hint}
					label={label}
					onChange={onChange}
					placeholdersLabel={placeholdersLabel}
					title={title}
					value={value}
				/>
			);
		}
		case "key-value-list": {
			const {
				addLabel,
				channelIdLabel,
				className,
				disabled,
				getChannelIdFromLinkLabel,
				label,
				max,
				min,
				onChange,
				pasteLinkPlaceholder,
				removeLabel,
				speedLabel,
				step,
				title,
				value
			} = settingProps;
			return (
				<KeyValueList
					addLabel={addLabel}
					channelIdLabel={channelIdLabel}
					className={className}
					disabled={disabled}
					getChannelIdFromLinkLabel={getChannelIdFromLinkLabel}
					label={label}
					max={max}
					min={min}
					onChange={onChange}
					pasteLinkPlaceholder={pasteLinkPlaceholder}
					removeLabel={removeLabel}
					speedLabel={speedLabel}
					step={step}
					title={title}
					value={value}
				/>
			);
		}
		case "number": {
			const { className, disabled, label, max, min, onChange, step, value } = settingProps;
			return (
				<NumberInput
					className={className}
					disabled={disabled}
					label={label}
					max={max}
					min={min}
					onChange={onChange}
					step={step}
					value={value}
				/>
			);
		}
		case "ranked-list": {
			const {
				addLabel,
				className,
				disabled,
				label,
				moveDownLabel,
				moveUpLabel,
				onChange,
				options,
				removeLabel,
				title,
				value
			} = settingProps;
			return (
				<RankedList
					addLabel={addLabel}
					className={className}
					disabled={disabled}
					label={label}
					moveDownLabel={moveDownLabel}
					moveUpLabel={moveUpLabel}
					onChange={onChange}
					options={options}
					removeLabel={removeLabel}
					title={title}
					value={value}
				/>
			);
		}
		case "select": {
			const { className, disabled, id, label, loading, onChange, options, selectedOption, title } =
				settingProps;
			return (
				<Select
					className={className}
					disabled={disabled}
					id={id}
					label={label}
					loading={loading}
					onChange={onChange}
					options={options}
					selectedOption={selectedOption}
					title={title}
				/>
			);
		}
		case "slider": {
			const { disabled, initialValue, max, min, onChange, step } = settingProps;
			return (
				<Slider
					disabled={disabled}
					initialValue={initialValue}
					max={max}
					min={min}
					onChange={onChange}
					step={step}
				/>
			);
		}
		case "string-list": {
			const {
				addLabel,
				className,
				disabled,
				itemLabel,
				label,
				max,
				onChange,
				removeLabel,
				title,
				value
			} = settingProps;
			return (
				<StringList
					addLabel={addLabel}
					className={className}
					disabled={disabled}
					itemLabel={itemLabel}
					label={label}
					max={max}
					onChange={onChange}
					removeLabel={removeLabel}
					title={title}
					value={value}
				/>
			);
		}
		case "text-input": {
			const {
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
			} = settingProps;
			return (
				<TextInput
					className={className}
					disabled={disabled}
					error={error}
					hint={hint}
					input_type={input_type}
					isValid={isValid}
					label={label}
					onChange={onChange}
					title={title}
					value={value}
				/>
			);
		}
	}
}
