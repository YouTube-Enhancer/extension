import { forwardRef } from "react";

import type { TFunction } from "@/src/pipeline/utils";
import type { Nullable } from "@/src/types";
import type { editor } from "@/src/utils/monaco";

import { useSettings } from "@/src/components/Settings/Settings";
import { cn } from "@/src/utils/style";

import "./index.css";

/**
 * Monaco's `MarkerSeverity` (Hint 1, Info 2, Warning 4, Error 8), inlined instead of imported.
 * The build groups every module of the `monaco-editor` package into a single chunk, so even this
 * otherwise-leaf import would drag the whole 4.6 MB editor into the settings page's entry graph.
 * These four values are Monaco's published API and do not change between releases.
 */
const MarkerSeverity = { Error: 8, Hint: 1, Info: 2, Warning: 4 } as const;
type EditorProblemsProps = {
	className: string;
	editor: Nullable<editor.IStandaloneCodeEditor>;
	problems: editor.IMarker[];
	t?: TFunction;
};
const EditorProblems = forwardRef<HTMLDivElement, EditorProblemsProps>(
	({ className, editor, problems, t: tProp }, ref) => {
		const t = tProp ?? useSettings().i18nInstance.t;
		const getIcon = (severity: number) => {
			switch (severity) {
				case MarkerSeverity.Error:
					return "error";
				case MarkerSeverity.Hint:
					return "hint";
				case MarkerSeverity.Info:
					return "info";
				case MarkerSeverity.Warning:
					return "warning";
				default:
					return "";
			}
		};
		return (
			<div className={cn("bg-[#1e1e1e]", className)} ref={ref}>
				{problems.length === 0 && (
					<div className="center p-1">
						{t((translations) => translations.settings.sections.customCSS.extras.noProblems)}
					</div>
				)}
				{problems.map((problem) => (
					<div
						className="center hover:bg-[#2e2e2e'] flex max-h-6 cursor-pointer gap-1 text-[13px] text-[#cccccc]"
						key={`${problem.startLineNumber}-${problem.startColumn}-${problem.code && typeof problem.code === "object" && "value" in problem.code ? problem.code.value : problem.code}`}
						onClick={() => {
							if (!editor) return;
							editor.focus();
							editor.revealLine(problem.startLineNumber);
							editor.setPosition({
								column: problem.startColumn,
								lineNumber: problem.startLineNumber
							});
						}}
						onKeyDown={(e) => {
							if (e.key === "Enter" || e.key === " ") {
								e.preventDefault();
								if (!editor) return;
								editor.focus();
								editor.revealLine(problem.startLineNumber);
								editor.setPosition({
									column: problem.startColumn,
									lineNumber: problem.startLineNumber
								});
							}
						}}
						role="button"
						tabIndex={0}
					>
						<div className={`marker-icon ${getIcon(problem.severity)}`}>
							<div className={`codicon codicon-${getIcon(problem.severity)}`} />
						</div>
						<div className="marker-message-details-container">
							<div className="marker-message-line details-container">
								<div className="marker-message">
									<span>{problem.message}</span>
								</div>
								{problem.source && (
									<>
										<div className="marker-source">
											<span>{problem.source}</span>
										</div>
										<div className="marker-code">
											<span>
												{problem.code && typeof problem.code === "string"
													? `(${problem.code})`
													: ""}
											</span>
										</div>
									</>
								)}
								<span className="marker-line">{`[Ln ${problem.startLineNumber}, Col ${problem.startColumn}]`}</span>
							</div>
						</div>
					</div>
				))}
			</div>
		);
	}
);
EditorProblems.displayName = "EditorProblems";
export default EditorProblems;
