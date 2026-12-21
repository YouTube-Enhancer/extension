# Contributing to YouTube Enhancer

## 🚀 Overview

This project enhances the YouTube viewing experience through a modular, highly customizable browser extension. It is built around isolated feature modules that integrate with the YouTube player lifecycle.

Contributions are welcome from developers interested in:

- Frontend architecture
- React + TypeScript
- Complex state and lifecycle management

Non-developers can contribute too — see [Internationalization](#-internationalization-i18n) for translations.

---

## 🌐 Internationalization (i18n)

### Crowdin Translation Project

YouTube Enhancer supports multiple languages to provide a more inclusive experience for users around the world. We use [Crowdin](https://crowdin.com/project/youtube-enhancer) for managing translations.

### Contributing Translations

We welcome contributions to improve translations and make the extension accessible to a wider audience:

1. Visit our [Crowdin project](https://crowdin.com/project/youtube-enhancer)
2. Select your language and start translating
3. If your language is not listed, feel free to request its addition

### Context Screenshots

Crowdin shows a screenshot next to each string so translators can see where it appears (options sections, the feature menu, player button tooltips). Refresh them after UI changes:

1. Set `CROWDIN_TOKEN` (a token with `project.screenshot` read/write scope) in the environment or `.env`
2. Run `pnpm crowdin:screenshots` - or `pnpm crowdin:screenshots -- --dry-run` to capture and inspect the PNGs in `playwright-screenshots/` without uploading

The script reuses the E2E harness: it requires a test-capable development build (checked and rebuilt automatically, same as the test suite) and runs a real browser window unless `PLAYWRIGHT_HEADLESS=1` is set. Re-runs replace same-named screenshots, and a coverage report lists any strings that could not be tagged.

---

## 🌿 Branching Strategy (Important)

All contributions **must** be based on the `dev` branch — **not** `main`.

- **`dev`** is the active development branch. All new features and bug fixes land here first.
- **`main`** is reserved for stable releases. It is updated only when `dev` is merged into it as part of cutting a new release.

```text
feature/your-feature ──► dev ──► main (release only)
```

What this means for you:

1. Fork/clone the repo and check out `dev`: `git checkout dev`
2. Create your working branch from `dev`: `git checkout -b feature/your-feature-name`
3. Open your PR targeting **`dev`**, never `main`

PRs opened against `main` will be asked to retarget `dev`.

---

## ⚡ Quick Start (TL;DR)

1. Check out `dev` and branch from it: `git checkout dev && git checkout -b feature/your-feature-name`
2. Install dependencies: `pnpm install`
3. Start dev server: `pnpm run dev`
4. Create a feature in `src/features/myNewFeature/`:
   - `index.metadata.ts` → schema + settings UI + i18n
   - `index.ts` → lifecycle + logic

5. Add translations in `public/locales/`
6. Manually test on multiple YouTube pages
7. Submit a PR targeting `dev`, using Conventional Commits

---

## 🛠️ Development Setup

1. **Prerequisites:** Node.js and pnpm installed
2. **Install dependencies:** `pnpm install`
3. **Run dev server:** `pnpm run dev` (hot reload enabled)
4. **Testing:**
   Changes on this branch are verified with `pnpm run lint` and `pnpm run typecheck`, unit tests via `pnpm run test:unit`, and end-to-end tests via `pnpm run test` (Playwright, chromium project — build a development version first, stop `pnpm run dev`, and issue one Playwright command at a time; run rules live in `tests/README.md`). The **manual verification** using the [Manual Testing Checklist](#-manual-testing-checklist) below still owns every behavior the automated suites do not cover.
   Your feature must be validated across multiple YouTube states (watch, live, navigation, etc.).

**Build-script approvals:** pnpm asks before a dependency runs its install script; approve with `pnpm approve-builds`, which records the decision in `pnpm-workspace.yaml` under `allowBuilds`. `package.json` has no `allowScripts` field — build approvals live only in `pnpm-workspace.yaml`.

---

## 🔧 Code Quality

Before new code gets merged into the repository, automated lint tests verify the format of the code.

It is recommended to test your code before committing by running:

1. Lint check: `pnpm run lint`
2. Fix lint errors: `pnpm run lint:fix`
3. Type check: `pnpm run typecheck`

Commits also run a husky pre-commit hook: it formats the staged files, and whenever code files are staged it executes `pnpm run lint` and `pnpm run typecheck`. Run `pnpm run typecheck` yourself before pushing as well. `pnpm run verify` chains that gate in one command — `lint`, then `typecheck`, then `build`, cheapest first so failures surface fast; `build` earns its place because it alone runs metadata validation and locale-key completeness. It is **static + build only** — it never exercises the extension, so behavioral verification stays with the [Manual Testing Checklist](#-manual-testing-checklist) below. Note that oxlint's `correctness` category is intentionally off for ESLint parity (`.oxlintrc.json`), so `verify` runs the same rule set the project had under ESLint, not a stricter one.

> You won't need to do this if you use a [supported editor](https://marketplace.visualstudio.com/items?itemName=oxc.oxc-vscode), as the process is automated.

---

## 🏗️ Architecture Overview

```
Extension Core
    │
    ├── Feature Registry (auto-discovers features)
    │
    ├── Content Script (runs on YouTube pages)
    │
    ├── Popup/UI (options page)
    │
    └── Feature Modules (src/features/*)
         │
         ├── index.metadata.ts (config + schema + UI definition)
         └── index.ts (lifecycle + behavior)
```

---

## ✨ The Feature Contract (Blueprint)

Every feature must follow this contract to ensure consistency and stability.

### 1. Directory Structure

```
src/features/myNewFeature/
```

---

### 2. Mandatory Files

- `index.metadata.ts` → configuration, schema, settings UI
- `index.ts` → feature logic and lifecycle

---

### 3. Implementation Steps

---

### Step 1: Update Global Configuration

- Open `src/types/index.ts`
- Add your feature to the `configuration` type:

```ts
// #region Configuration types
export type configuration = {
	// ... other existing features ...
	myNewFeature: {
		anotherSetting: number;
		enabled: boolean;
		someSetting: string;
	};
};
```

Why: Ensures the feature is globally recognized and configurable.

---

### Step 2: Define Metadata & Settings UI

- Create `index.metadata.ts`
- Use `createFeatureMetadata()` to define your feature metadata, and export it as a named `metadata` const. The feature registry discovers features by that exact export name.

#### Requirements

- `config` describes every setting as a `field(schema, defaultValue)` — the registry derives defaults and validation from it
- `config` must include an `enabled` field with a default of `false`
- `id` must match the feature folder name
- `settings` defines UI (required); setting ids are prefixed with the feature id (e.g. `myNewFeature.enabled`)

#### i18n (Required)

All user-facing text must use the `t` function.

Why: Prevents hardcoded UI and enables localization.

---

### Example Pattern

```ts
import { z } from "zod/v4-mini";

import { createFeatureMetadata } from "@/src/features/_registry/createFeatureMetadata";
import { field } from "@/src/features/_registry/defineConfig";

export const metadata = createFeatureMetadata({
	config: {
		enabled: field(z.boolean(), false),
		someSetting: field(z.string(), "defaultValue"),
		anotherSetting: field(z.number(), 5)
	},
	id: "myNewFeature",
	sectionTitle: (t) => t((tr) => tr.settings.sections.myNewFeature.title),
	settings: [
		{
			children: [
				{
					component: "checkbox",
					id: "myNewFeature.enabled",
					label: (t) => t((tr) => tr.settings.sections.myNewFeature.enable.label),
					title: (t) => t((tr) => tr.settings.sections.myNewFeature.enable.title)
				},
				{
					component: "input",
					id: "myNewFeature.someSetting",
					label: (t) => t((tr) => tr.settings.sections.myNewFeature.settings.someSetting.label),
					title: (t) => t((tr) => tr.settings.sections.myNewFeature.settings.someSetting.title)
				},
				{
					component: "number",
					id: "myNewFeature.anotherSetting",
					label: (t) => t((tr) => tr.settings.sections.myNewFeature.settings.anotherSetting.label),
					max: 100,
					min: 1,
					step: 1,
					title: (t) => t((tr) => tr.settings.sections.myNewFeature.settings.anotherSetting.title)
				}
			],
			section: "myNewFeature",
			type: "group"
		}
	]
});
```

📌 Add translations in:
`public/locales/en-US.json`

---

### Step 3: Implement Logic

- Create `index.ts`
- Import the metadata from "./index.metadata"
- Use `createFeature()` wrapper, spreading the metadata and adding lifecycle methods
- Export default:

```ts
import { createFeature } from "@/src/features/_registry/createFeature";
import { metadata } from "./index.metadata";

export default createFeature({
	...metadata,
	// Add lifecycle methods here (onEnable, onDisable, onConfigChange, etc.)
	onEnable: (config) => {
		// Enable logic
	},
	onDisable: (config) => {
		// Disable/cleanup logic
	},
	onConfigChange: (config) => {
		// Handle config updates
	}
});
```

---

## ⚙️ Lifecycle Methods

| Method           | When it runs                                                                                                | Purpose                 | Notes                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------ |
| `onInit`         | Once, in the post-registration enable pass (before onEnable; only for features that pass is still enabling) | Initial setup           | Startup work for a normally-loaded feature belongs in onEnable — see AGENTS.md |
| `onEnable`       | When feature is enabled                                                                                     | Activate behavior       | Must be idempotent                                                             |
| `onDisable`      | When feature is disabled                                                                                    | Cleanup                 | Remove DOM, listeners, timers, observers                                       |
| `onConfigChange` | When settings change                                                                                        | React to config updates | Prefer incremental updates                                                     |
| `onNavigate`     | YouTube SPA navigation                                                                                      | Re-sync behavior        | DOM resets on navigation                                                       |

---

## ⚠️ Common Mistakes

- Missing i18n (hardcoded strings)
- Forgetting the `enabled` field (default `false`) in `config`
- Missing cleanup in `onDisable`
- Direct state mutation instead of `stateAPI`
- Ignoring SPA navigation (`onNavigate`)
- Hardcoded UI placement instead of config-based rendering
- Forgetting to fully define `settings` array contents

---

## 🧪 Manual Testing Checklist

### Core Behavior

- Feature initializes correctly
- Enable/disable works
- Settings apply immediately

### Page Coverage

- Watch page
- Live streams
- Search results
- Channel pages

### Navigation

- Works across SPA navigation
- No duplicate DOM elements

### UI

- Buttons render correctly
- No layout glitches
- Interactions work as expected

### State

- Persists correctly (if enabled)
- Survives reloads (if configured)

### Performance

- No noticeable lag
- No excessive re-renders

---

## ⚛️ Advanced Patterns

### State Management

- Define in `FeatureState`
- Use `FeatureBaseWithState<K>`
- Access via `stateAPI`

Never mutate state directly.

---

### Messaging (Cross-Context)

Interaction between the content script, popups, or background services must use the specific functions exported from `src/utils/message`. Do not assume a general messaging bus.

- **Content $\to$ Content/Background:** Use `sendContentMessage(type, action, data?)` or `sendContentToBackgroundMessage(type, data?)` for directed communication.
- **Extension $\to$ Content:** Use `sendExtensionMessage(type, action, data?)` or `sendExtensionOnlyMessage(type, data)` when communicating from the extension side.
- **Listening:** Use `waitForSpecificMessage` to reliably listen for expected responses or events from other parts of the system.

Do not implement custom messaging systems.

---

### UI / DOM Interaction

#### Buttons

Buttons are defined in the `buttons` array passed to `createFeature()`. Each button object has the following keys (`name` and `add` are required):

- `name`: A unique string identifier for the button.
- `add`: An async function that receives the feature's configuration. It should call `addFeatureButton({ buttonName, placement, listener, fullscreenPlacement, ... })` to add the button and set up any necessary event listeners. `buttonName`, `placement`, `listener` and `fullscreenPlacement` are required — `fullscreenPlacement` has no name-derived default, so pass the feature's config value (e.g. `config.button.fullscreenPlacement`). `label`, `icon`, `isToggle`, `initialChecked` (defaults to `false`) and `labelResolver` are optional and default from the button name (the `pages.content.features.<buttonName>.button.label` i18n key, `getFeatureIcon`, and a re-derivation of that label for locale changes), so a call site only passes what it actually overrides.
- `remove` (optional): An async function that receives the button's placement. It **overrides the default teardown entirely** — only provide it when the default cleanup is not enough for this button.
- `onRemove` (optional): An async function that receives the button's placement. It runs **after** the default teardown for extra cleanup (state resets, listeners the default does not know about). Use it instead of `remove` when you only need to add cleanup, not replace it.
- **Default teardown** (when `remove` is omitted): calls `removeFeatureButton(name, placement)` and then `eventManager.removeEventListeners(featureId)`, followed by `onRemove` if provided. Most features need no custom `remove` — see AGENTS.md's Button Features section for when a custom `remove` or `onRemove` is warranted.
- `shouldRender` (optional): A function that receives the feature's configuration and returns a boolean indicating whether the button should be rendered.
- **Critical:** Always make sure buttons and event listeners are cleaned up when the feature is disabled — the default teardown does this for you unless you override `remove`, in which case your `remove` owns all of it.
- **Example Pattern:**

```typescript
buttons: [
	{
		name: "myFeatureButton",
		add: async ({ button: { fullscreenPlacement, placement } }) => {
			await addFeatureButton({
				buttonName: "myFeatureButton",
				fullscreenPlacement,
				initialChecked: false, // Optional: starting checked state for toggles (defaults to false)
				isToggle: true, // Optional: set to true for toggle buttons
				listener: (checked) => {
					// Handle click/toggle
				},
				placement
			});
			// Add event listeners here if needed
		},
		// Optional — omit `remove` and the default teardown runs instead (see above)
		remove: async (placement) => {
			await removeFeatureButton("myFeatureButton", placement);
			// Remove event listeners here
		},
		shouldRender: (config) => {
			// Return true/false based on config
			return config.mode === "global";
		}
	}
];
```

---

#### DOM Utilities

Use helpers like:

- `createStyledElement(...)`, `conditionalStyles(...)`, `createSVGElement(...)`, `createTooltip(...)`, `modifyElementClassList(...)`, `modifyElementsClassList(...)`, `waitForElement(...)`, `waitForAllElements(...)`

Do not manually manipulate the DOM where utilities exist.

---

## 🎬 Feature Demo Videos

Every feature ships with a short demo clip on the website. Clips are not screen-captured by hand: each one is a scenario in `scripts/demos/scenarios/` that Playwright records and ffmpeg encodes, with captions burned into the video at record time.

### Where demos live

One scenario file per feature: `scripts/demos/scenarios/<yourFeature>.ts`. The file holds every clip for that feature: the main clip under `base`, plus one clip per setting under `settings`, keyed by the setting's exact config path. Register the file in `scripts/demos/scenarios/index.ts`. Shared capture logic belongs in a sibling `*Helpers.ts` module, which is not registered.

### Clip rules

- The encoder enforces **4-30 s, 1280x720, at most 3 MB**; a clip outside the budget fails by name instead of shipping. Prefer waits the run already spends over adding new dwells.
- Every visible claim gets an **`expect` gate that can actually fail**. Probe the real DOM before asserting a selector, never guess, and name the probed element in a comment.
- **Captions are burned in**: `showCaption` / `hideCaption` / `captionFor` narrate inside the clip, `showActionOverlay` labels gestures, and the `caption:` field is the text shown under the video on the site. The house rules (present tense, about 60 characters, at least 2 s on screen, top-center so they never sit under the player controls) live in `scripts/demos/captions.ts`. Changing any of this later means re-recording the clip.
- Content-dependent clips (feed scans) can fail with a "no subject" reason; that is the documented fallback, not a bug.

### Recording and shipping

1. `pnpm demos -- --only <clipId>` records and encodes just your clip. **`--only` matches the clip id, not the feature name.** Read the `[encode]` line for the duration and size validation. Prefix the command with `PLAYWRIGHT_HEADLESS=1` to run without browser windows (recommended: nothing on your desktop can interfere with a recording). After editing existing clips, `pnpm demos -- --stale` records only the new or changed ones (content hash against the manifest) instead of everything; a plain `pnpm demos` records all of them.
2. Clips with `requiresAuth: true` need `pnpm run test:auth` first (a headed Chrome opens for a manual login).
3. `pnpm demos:emit` copies the media into the sibling `youtube-enhancer-website` checkout and regenerates `src/content/feature-media.generated.ts`. That file is generated; never edit it by hand.
4. Finish with `pnpm run lint`, `pnpm run typecheck`, `pnpm run test:unit`.

Run one Playwright-backed command at a time, never while `pnpm test` is running. Captions and the trim origin are fixed at record time, so editing a scenario after recording makes its clip stale; re-record it.

### Example pattern

```ts
import { enableFeature } from "@/src/utils/_tests/features";
import { expect } from "@/tests/harness";

import type { FeatureDemo } from "../types";

import { hideCaption, showCaption } from "../captions";

export const myFeature: FeatureDemo<"myFeature"> = {
	base: {
		caption: "My feature", // shown under the video on the site
		id: "myFeature", // unique clip id, used by --only and file naming
		pageType: "watch",
		run: async (page) => {
			// 1. narrate the before state
			await showCaption(page, "The toggle is missing");
			// 2. act (use real pointer input where possible)
			await enableFeature(page, "myFeature.enabled");
			// 3. gate on the visible result; the gate must be able to fail
			await expect.poll(() => readTogglePresent(page), { timeout: 5_000 }).toBe(true);
			// 4. leave the claim readable on camera, then clear the caption
			await page.waitForTimeout(2000);
			await hideCaption(page);
		},
		siteKey: "my-feature" // the feature's settings-page slug
	},
	featureId: "myFeature",
	settings: {
		// one clip per setting, keyed by the setting's exact config path
		"myFeature.someOption": {
			caption: "My feature: option clip",
			id: "myFeatureOption",
			pageType: "watch",
			run: async (page) => {
				/* ... */
			},
			siteKey: "my-feature"
		}
	}
};
```

---

## 🧩 Architecture Guidelines

- Features must be fully encapsulated
- Shared logic goes in `src/utils/`
- Always clean up in `onDisable`
- Follow existing patterns (don’t introduce new ones unnecessarily)
- Avoid heavy logic in navigation/event loops
- [DRY principle](https://en.wikipedia.org/wiki/Don%27t_repeat_yourself)
- [Rule of three](<https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)>)
- [Single source of truth](https://en.wikipedia.org/wiki/Single_source_of_truth)

---

## ✅ Pull Request Requirements

When creating [Bug Report issues](https://github.com/YouTube-Enhancer/extension/issues/new?assignees=&labels=&projects=&template=bug_report.md&title=), follow the template and explain the issue in a clear and straightforward manner.

- Targets the `dev` branch (not `main`)
- Meaningful, descriptive title — Conventional Commits format is preferred for PR titles, though not strictly enforced
- Description briefly explains the goal of the PR and the changes it brings to the codebase
- Follows Feature Contract
- Ships a demo clip when the feature is demoable, or explains why it cannot be demoed (see Feature Demo Videos)
- Fully localized (no hardcoded strings)
- No console errors/warnings
- Manual testing completed
- No memory leaks
- Consistent with project structure

---

## 💾 Contribution Workflow

Follow a strict workflow cycle:

1.  **Branching:** Always branch from `dev` — never from `main`. `dev` holds the latest features and fixes; `main` is only updated when `dev` is merged in for a release. Run: `git checkout dev && git checkout -b feature/your-feature-name`.
2.  **Development Cycle:** Implement small, focused changes. When designing logic, adopt the **Red-Green-Refactor** methodology.
3.  **Modification:** After implementing logic, first explore existing subdirectories in `src/utils/` (e.g., dom, format, logging, math, messaging, plugins, style, color, deep-dark-theme) to see if your utility fits into an existing category. If so, place it there. Otherwise, update the best-fitting `src/utils/` category subdirectory for general-purpose utilities (create a new category directory named for the domain if none fits).
4.  **Committing:** Commit only when the feature is functionally complete and manually verified.
5.  **Conventional Commits:** All commits **must** follow the [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) specification (`type(scope): message`), with messages that meaningfully describe the change itself. Because our release CI/CD workflow is automated, we rely on this convention for semantic versioning ([why](https://www.conventionalcommits.org/en/v1.0.0/#why-use-conventional-commits)).
    - **feat:** For new features.
    - **fix:** For bug fixes.
    - **refactor:** For code restructuring without adding features or fixing bugs.
    - **chore:** For build scripts or tooling changes.
6.  **Pull Request:** Open your PR against the **`dev`** branch. PRs targeting `main` will be redirected to `dev`, as `main` is reserved for release merges.
