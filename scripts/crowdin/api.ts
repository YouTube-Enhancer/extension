/**
 * Minimal Crowdin API v2 client for context screenshots: list source strings, replace a
 * screenshot by name, and tag string regions on it. The project id matches the one in
 * `src/i18n/updateLocalePercentages.ts`.
 */

import type { Rect } from "./matching";

const API_BASE = "https://api.crowdin.com/api/v2";
export const CROWDIN_PROJECT_ID = 627048;
/** Crowdin counts requests per minute; one per second keeps a long run under any documented cap. */
const MIN_REQUEST_INTERVAL_MS = 1000;

export type CrowdinString = { id: number; identifier: string; text: string };

export type ScreenshotTag = { position: Rect; stringId: number };

export class CrowdinApiError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
		this.name = "CrowdinApiError";
	}
}

export class CrowdinClient {
	private lastRequestAt = 0;

	constructor(
		private readonly token: string,
		private readonly projectId: number = CROWDIN_PROJECT_ID
	) {}

	/** Tags a batch of string regions; positions are in uploaded-image pixels. */
	async addTags(screenshotId: number, tags: ScreenshotTag[]): Promise<void> {
		if (tags.length === 0) return;
		await this.request(`/projects/${this.projectId}/screenshots/${screenshotId}/tags`, {
			body: JSON.stringify(tags),
			headers: { "Content-Type": "application/json" },
			method: "POST"
		});
	}

	async deleteScreenshot(screenshotId: number): Promise<void> {
		await this.request(`/projects/${this.projectId}/screenshots/${screenshotId}`, {
			method: "DELETE"
		});
	}

	/** Existing screenshots by name, for delete-before-upload idempotency. */
	async listScreenshots(): Promise<Map<string, number>> {
		const byName = new Map<string, number>();
		for (let offset = 0; ; offset += 500) {
			const page = await this.request<{
				data: { data: { id: number; name: string } }[];
				pagination: { limit: number; offset: number };
			}>(`/projects/${this.projectId}/screenshots?limit=500&offset=${offset}`);
			for (const entry of page.data) byName.set(entry.data.name, entry.data.id);
			if (page.data.length < page.pagination.limit) break;
		}
		return byName;
	}

	/** Every source string of the project, paged. */
	async listStrings(): Promise<CrowdinString[]> {
		const out: CrowdinString[] = [];
		for (let offset = 0; ; offset += 500) {
			const page = await this.request<{
				data: { data: CrowdinString }[];
				pagination: { limit: number; offset: number };
			}>(`/projects/${this.projectId}/strings?limit=500&offset=${offset}`);
			out.push(...page.data.map((entry) => entry.data));
			if (page.data.length < page.pagination.limit) break;
		}
		return out;
	}

	/**
	 * Uploads the PNG as a raw binary body, then registers it; returns the server-reported
	 * size. Crowdin v2 takes no multipart anywhere: raw bytes plus a URL-encoded filename
	 * header, and a JSON { name, storageId } call to attach it to the project.
	 */
	async uploadScreenshot(
		name: string,
		png: Buffer
	): Promise<{ height: number; id: number; width: number }> {
		// Crowdin decodes Crowdin-API-FileName before validating it, so URL-encoding hides
		// nothing: strip the forbidden characters outright (error-message capture names
		// carry full URLs, and ":" "/" "?" are all rejected).
		const safeName = name.replace(/[\\/:*?"<>|]+/g, "-");
		const storage = await this.request<{ data: { id: number } }>("/storages", {
			body: new Uint8Array(png),
			headers: {
				"Content-Type": "image/png",
				"Crowdin-API-FileName": encodeURIComponent(`${safeName}.png`)
			},
			method: "POST"
		});
		const screenshot = await this.request<{
			data: { id: number; size: { height: number; width: number } };
		}>(`/projects/${this.projectId}/screenshots`, {
			// The registered name must carry the extension of the stored file (fileExtensionFalse).
			body: JSON.stringify({ name: `${safeName}.png`, storageId: storage.data.id }),
			headers: { "Content-Type": "application/json" },
			method: "POST"
		});
		return {
			height: screenshot.data.size.height,
			id: screenshot.data.id,
			width: screenshot.data.size.width
		};
	}

	private async request<T = unknown>(
		path: string,
		init: RequestInit = {},
		attempt = 0
	): Promise<T> {
		const wait = MIN_REQUEST_INTERVAL_MS - (Date.now() - this.lastRequestAt);
		if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
		this.lastRequestAt = Date.now();
		const response = await fetch(`${API_BASE}${path}`, {
			...init,
			headers: { Authorization: `Bearer ${this.token}`, ...init.headers }
		});
		// A mid-run 429 would abort the wipe-and-upload sequence halfway; wait out the
		// window and retry a few times before giving up.
		if (response.status === 429 && attempt < 3) {
			await new Promise((resolve) => setTimeout(resolve, 5_000));
			return this.request<T>(path, init, attempt + 1);
		}
		if (!response.ok) {
			const body = await response.text().catch(() => "");
			throw new CrowdinApiError(
				`Crowdin ${init.method ?? "GET"} ${path} failed (${response.status}): ${body.slice(0, 300)}`,
				response.status
			);
		}
		if (response.status === 204) return undefined as T;
		return (await response.json()) as T;
	}
}
