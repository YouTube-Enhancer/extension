import type { Monaco } from "@monaco-editor/react";

import React, {
	Suspense,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useReducer,
	useRef
} from "react";

import type { TFunction } from "@/src/pipeline/utils";
import type { Nullable } from "@/src/types";
import type { editor } from "@/src/utils/monaco";

import useDebounceFn from "@/src/hooks/useDebounce";
import { cn } from "@/src/utils/style";

import { editorOptions } from "./editorOptions";
import EditorProblems from "./EditorProblems";
import ExpandButton from "./ExpandButton";
import { buildCssShareUrl, canShareCustomCss } from "./share";
import ShareButton from "./ShareButton";

export type CSSEditorProps = {
	className?: string;
	disabled: boolean;
	/** Collapsed editor height in px (default 500); expanded mode still uses the viewport. */
	height?: number;
	onChange: (value: string) => void;
	/** Monaco-level read-only: scrollable/selectable preview that cannot emit changes or be shared. */
	readOnly?: boolean;
	t?: TFunction;
	value: string;
};
type ScrollPosition = {
	x: number;
	y: number;
};

/**
 * The worker wiring must run before Monaco mounts, and loading it through this boundary is what
 * keeps `monaco-editor` (4.6 MB) out of the settings pages' entry graph. CSSEditor's own chrome —
 * the expand button and the problems list — still renders synchronously at full height, so only the
 * editor box (500 px unless a caller passes `height`) is deferred and the layout cannot shift.
 */
const Editor = React.lazy(() =>
	import("@monaco-editor/react").then(async (module) => {
		await import("./editorWorkerConfig");
		return { default: module.Editor };
	})
);
const CSSEditor: React.FC<CSSEditorProps> = ({
	className,
	disabled,
	height = 500,
	onChange,
	readOnly = false,
	t,
	value
}) => {
	const editorRef = useRef<Nullable<editor.IStandaloneCodeEditor>>(null);
	const monacoRef = useRef<Nullable<Monaco>>(null);
	const editorProblemsRef = useRef<Nullable<HTMLDivElement>>(null);
	const expandButtonRef = useRef<Nullable<HTMLInputElement>>(null);
	const onChangeRef = useRef(onChange);
	useEffect(() => {
		onChangeRef.current = onChange;
	}, [onChange]);
	const lastEmittedValueRef = useRef(value);
	const [state, dispatch] = useReducer(reducer, {
		editorValue: value,
		initialBodyOverflow: "",
		isExpanded: false,
		pageScroll: { x: 0, y: 0 },
		problems: [],
		viewportHeight: document.documentElement.clientHeight
	});
	// Sync external value changes (e.g. settings import/reset) into the editor
	useEffect(() => {
		if (value !== lastEmittedValueRef.current) {
			lastEmittedValueRef.current = value;
			dispatch({ payload: value, type: "SET_EDITOR_VALUE" });
		}
	}, [value]);
	const debouncedOnChange = useDebounceFn((val: string) => {
		lastEmittedValueRef.current = val;
		onChangeRef.current(val);
	}, 500);
	const expandedEditorHeight = useMemo(() => {
		const expandButtonHeight = expandButtonRef.current?.clientHeight ?? 0;
		const editorProblemsHeight = editorProblemsRef.current?.clientHeight ?? 0;
		return state.viewportHeight - (expandButtonHeight + editorProblemsHeight + 12);
	}, [state.viewportHeight, state.problems]);
	const flushSave = useCallback(() => {
		const currentValue = editorRef.current?.getValue() ?? "";
		lastEmittedValueRef.current = currentValue;
		onChangeRef.current(currentValue);
	}, []);
	const handleEditorDidMount = useCallback(
		(editorInstance: editor.IStandaloneCodeEditor, monaco: Monaco) => {
			editorRef.current = editorInstance;
			monacoRef.current = monaco;
			editorInstance.onDidBlurEditorText(() => {
				flushSave();
			});
		},
		[flushSave]
	);
	/**
	 * Flushes the current editor value through the normal change path first, so the shared text is
	 * exactly what the user sees (including edits still inside the debounce window), then opens the
	 * website share page with the CSS in the fragment. Falls back to the component state when the
	 * lazy editor has not mounted yet, so sharing can never clear the stored code with an empty
	 * flush.
	 */
	const handleShare = useCallback(() => {
		const currentValue = editorRef.current?.getValue() ?? state.editorValue;
		lastEmittedValueRef.current = currentValue;
		onChangeRef.current(currentValue);
		window.open(buildCssShareUrl(currentValue), "_blank", "noopener,noreferrer");
	}, [state.editorValue]);
	const handleEditorChange = useCallback(
		(val: string = "") => {
			dispatch({ payload: val, type: "SET_EDITOR_VALUE" });
			debouncedOnChange(val);
		},
		[debouncedOnChange]
	);
	const expandEditor = () => {
		dispatch({ payload: { x: window.scrollX, y: window.scrollY }, type: "SET_SCROLL" });
		dispatch({ payload: true, type: "SET_EXPANDED" });
		dispatch({ payload: document.body.style.overflow, type: "SET_BODY_OVERFLOW" });
		document.body.style.overflow = "hidden";
		editorRef.current?.focus();
	};
	const collapseEditor = () => {
		const { initialBodyOverflow } = state;
		document.body.style.overflow = initialBodyOverflow;
		dispatch({ payload: false, type: "SET_EXPANDED" });
		editorRef.current?.focus();
	};
	useLayoutEffect(() => {
		if (!state.isExpanded) window.scrollTo(state.pageScroll.x, state.pageScroll.y);
	}, [state.isExpanded, state.pageScroll]);
	useEffect(() => {
		const onResize = () =>
			dispatch({ payload: document.documentElement.clientHeight, type: "SET_VIEWPORT_HEIGHT" });
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, []);
	return (
		<div
			className={cn(className, {
				"fixed top-0 left-0 z-[1000] w-screen h-screen bg-[#23272a] flex flex-col":
					state.isExpanded,
				"w-full flex flex-col": !state.isExpanded
			})}
		>
			<div className="flex flex-row">
				<ExpandButton
					isExpanded={state.isExpanded}
					onToggle={() => (state.isExpanded ? collapseEditor() : expandEditor())}
					ref={expandButtonRef}
					t={t}
				/>
				{/* Read-only previews (e.g. pending-snippet review) have nothing to share onwards. */}
				{readOnly ? null : (
					<ShareButton
						disabled={!canShareCustomCss(state.editorValue, disabled)}
						onShare={handleShare}
						t={t}
					/>
				)}
			</div>
			<Suspense
				fallback={
					<div
						style={{
							height: state.isExpanded ? expandedEditorHeight : height,
							width: state.isExpanded ? document.documentElement.clientWidth : 600
						}}
					/>
				}
			>
				<Editor
					className={cn("size-full grow", {
						"cursor-not-allowed pointer-events-none": disabled && !readOnly
					})}
					height={state.isExpanded ? expandedEditorHeight : height}
					language="css"
					onChange={disabled || readOnly ? () => {} : handleEditorChange}
					onMount={handleEditorDidMount}
					onValidate={(newProblems) => dispatch({ payload: newProblems, type: "SET_PROBLEMS" })}
					options={readOnly ? { ...editorOptions, readOnly: true } : editorOptions}
					theme="vs-dark"
					value={state.editorValue}
					width={state.isExpanded ? document.documentElement.clientWidth : 600}
					wrapperProps={{ className: cn({ "cursor-not-allowed": disabled && !readOnly }) }}
				/>
			</Suspense>
			<EditorProblems
				className={cn("max-h-32 w-[600px] overflow-y-auto", {
					"cursor-not-allowed": disabled,
					"fixed bottom-0 left-0 w-full": state.isExpanded
				})}
				editor={editorRef.current}
				problems={state.problems}
				ref={editorProblemsRef}
				t={t}
			/>
		</div>
	);
};
export default CSSEditor;
type EditorAction =
	| { payload: boolean; type: "SET_EXPANDED" }
	| { payload: editor.IMarker[]; type: "SET_PROBLEMS" }
	| { payload: number; type: "SET_VIEWPORT_HEIGHT" }
	| { payload: ScrollPosition; type: "SET_SCROLL" }
	| { payload: string; type: "SET_BODY_OVERFLOW" }
	| { payload: string; type: "SET_EDITOR_VALUE" };

type EditorState = {
	editorValue: string;
	initialBodyOverflow: string;
	isExpanded: boolean;
	pageScroll: ScrollPosition;
	problems: editor.IMarker[];
	viewportHeight: number;
};

function reducer(state: EditorState, action: EditorAction): EditorState {
	switch (action.type) {
		case "SET_BODY_OVERFLOW":
			return { ...state, initialBodyOverflow: action.payload };
		case "SET_EDITOR_VALUE":
			return { ...state, editorValue: action.payload };
		case "SET_EXPANDED":
			return { ...state, isExpanded: action.payload };
		case "SET_PROBLEMS":
			return { ...state, problems: action.payload };
		case "SET_SCROLL":
			return { ...state, pageScroll: action.payload };
		case "SET_VIEWPORT_HEIGHT":
			return { ...state, viewportHeight: action.payload };
		default:
			return state;
	}
}
