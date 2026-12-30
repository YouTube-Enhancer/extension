import type { Manifest } from "webextension-polyfill";

import pkg from "../package.json";
import { availableLocales } from "./i18n/constants";
import { DEV_MODE } from "./utils/config/env";
import { YOUTUBE_MATCH_PATTERNS } from "./utils/url/constants";
const permissions: Manifest.Permission[] = [
	"activeTab",
	"storage",
	"tabs",
	"scripting",
	"downloads"
];
const hostPermissions: Manifest.MatchPattern[] = YOUTUBE_MATCH_PATTERNS;
/**
 * Only the project website may message the extension, to hand
 * a snippet over for review in the options page. The background re-checks the sender origin
 * before anything is stored.
 */
const externallyConnectable: { matches: Manifest.MatchPattern[] } = {
	matches: ["https://yt-enhancer.dev/*"]
};
/** The polyfill manifest types predate `externally_connectable`, so the Chromium manifest carries it by intersection. */
type ManifestWithExternallyConnectable = Manifest.WebExtensionManifest & {
	externally_connectable: { matches: Manifest.MatchPattern[] };
};
const baseResources = [
	"contentStyle.css",
	"/icons/icon_128.png",
	"/icons/icon_48.png",
	"/icons/icon_16.png",
	// The embedded bundle is not web-accessible: production never loads it by URL — the
	// background worker injects it with chrome.scripting.executeScript({ world: "MAIN", files })
	// (executeScript needs no web-accessible entry), and Chrome ≥157 refuses a page-initiated
	// chrome-extension:// module tag anyway. Exposing it would only hand every matched page a
	// fetchable copy of the bundle to load at a time of its choosing. The content script is
	// injected via the manifest and must not be page-loadable.
	...availableLocales.map((locale) => `/locales/${locale}.json`)
];
const devtoolsResources = DEV_MODE
	? [
			"src/pages/devtools/index.js",
			"src/pages/devtools/index.css",
			"src/pages/devtools/panel.js",
			"src/pages/devtools/panel.html"
		]
	: [];
const resources = [...baseResources, ...devtoolsResources];
const icons = {
	"16": "/icons/icon_16.png",
	"19": "/icons/icon_19.png",
	"38": "/icons/icon_38.png",
	"48": "/icons/icon_48.png",
	"128": "/icons/icon_128.png"
};
const action = {
	default_icon: "/icons/icon_48.png",
	default_popup: "src/pages/popup/index.html"
};
const devtoolsPage = DEV_MODE ? { devtools_page: "src/pages/devtools/index.html" } : {};
const baseManifest: Manifest.WebExtensionManifest = {
	action,
	author: pkg.author.name,
	background: {
		service_worker: "src/pages/background/index.js",
		type: "module"
	},
	content_scripts: [
		{
			all_frames: false,
			css: ["contentStyle.css"],
			js: ["src/pages/content/index.js"],
			matches: YOUTUBE_MATCH_PATTERNS,
			run_at: "document_start"
		},
		{
			// Snippet-delivery bridge for the website's "Use in extension" button (see
			// src/pages/websiteBridge/index.ts). Snippet pages only, production origin only in
			// committed code like `externally_connectable` above.
			all_frames: false,
			js: ["src/pages/websiteBridge/index.js"],
			matches: ["https://yt-enhancer.dev/css-snippets*"],
			run_at: "document_start"
		}
	],
	description: pkg.description,
	host_permissions: hostPermissions,
	icons,
	manifest_version: 3,
	name: pkg.displayName,
	options_ui: {
		page: "src/pages/options/index.html"
	},
	permissions,
	version: pkg.version,
	web_accessible_resources: [
		{
			matches: YOUTUBE_MATCH_PATTERNS,
			resources
		}
	],
	...devtoolsPage
};
const manifestV3: ManifestWithExternallyConnectable = {
	...baseManifest,
	externally_connectable: externallyConnectable
};
// Firefox does not support `externally_connectable` and warns about the unexpected property, so the
// Firefox manifest omits it; the background sender-origin check remains the boundary there.
const manifestV3Firefox: Manifest.WebExtensionManifest = {
	...baseManifest,
	background: {
		scripts: ["src/pages/background/index.js"],
		type: "module"
	},
	browser_specific_settings: {
		gecko: {
			data_collection_permissions: {
				required: ["none"]
			},
			id: "{c49b13b1-5dee-4345-925e-0c793377e3fa}",
			strict_min_version: "109.0"
		}
	}
};

export { manifestV3, manifestV3Firefox };
