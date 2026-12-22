# Build pipeline

Mechanics behind `pnpm run dev` and `pnpm run build`. The full command list lives in AGENTS.md → Build and Dev Commands.

## Dev (`pnpm run dev`, `pnpm run dev:firefox`)

Watch mode with hot reload (`tsx src/pipeline/dev.ts`):

- Builds write into `dist/Chrome` (`pnpm run dev:firefox` → `dist/Firefox`).
- Embedded-script changes hot-swap inside open YouTube tabs (features re-enable in place); content-script changes re-inject; background/manifest changes reload the extension.
- Options, popup, and devtools pages are served from a Vite dev server with React Fast Refresh.
- Chrome only; `--no-hmr` reloads pages instead, `--no-hot-reload` disables the hot-reload channel.
- Release-only steps are skipped; adding a new locale file needs a restart.

## Build (`pnpm run build`)

Full build in one process (`tsx src/pipeline/build.ts`):

1. Pre-build checks.
2. Both Vite bundles in parallel.
3. Manifests, output copies, README feature list, locale types, and release ZIPs (ZIPs are skipped in development builds).

The stages also run alone: `build:pre` / `build:bundle` / `build:post` (see the command list in AGENTS.md).
