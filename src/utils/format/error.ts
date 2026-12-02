/**
 * Renders an unknown thrown value for display: an error's stack (with each `cause` chain appended),
 * a plain string as-is, anything else pretty-printed as JSON (falling back to `String` for values
 * JSON cannot represent, such as circular structures).
 */
export function formatError(error: unknown): string {
	if (error && typeof error === "object") {
		const e = error as Record<string, unknown>;
		if ("message" in e && "stack" in e) {
			let result = e.stack as string;
			if (e.cause) {
				result += `\nCaused by: ${formatError(e.cause)}`;
			}
			return result;
		}
	}
	if (typeof error === "string") return error;
	try {
		return JSON.stringify(error, null, 2);
	} catch {
		return String(error);
	}
}

/**
 * Renders zod validation issues as a human-readable multi-line string: one `path: message` line
 * per issue, falling back to the bare message when the issue carries no path.
 */
export function formatZodIssues(
	issues: readonly { message: string; path?: PropertyKey[] }[]
): string {
	return issues
		.map((issue) => {
			const path = issue.path ?? [];
			return path.length > 0 ? `${path.map(String).join(".")}: ${issue.message}` : issue.message;
		})
		.join("\n");
}
