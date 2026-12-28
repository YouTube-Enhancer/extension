# Custom CSS snippet library

`snippets.json` is the source of truth for the snippet library published for
the Custom CSS feature. The website renders a generated snapshot of this file;
this repo's spec verifies every entry against live YouTube pages.

## Contributing a snippet

1. Add the entry to `snippets.json` (id, title, blurb, caveat, code,
   lastVerified). The `id` is a stable lowercase slug: it is the key the
   verification spec and the website library use, so never rename an existing
   one (retitle freely instead). State the license and attribution for
   snippets that are not your own original work in the pull request.
2. Only include tweaks with no dedicated extension feature. If a feature
   already does the job (Hide Shorts, Deep Dark, Custom Font Family, and so
   on), point readers at the feature instead of duplicating its rule as CSS.
3. Selectors must come from markup this codebase already targets (feature
   styles, themes, or harness helpers), not invented guesses.
4. Snippets must be self-contained declarations: no `url(...)`, `@import`, or
   script-execution CSS. Published snippets run on users' YouTube pages, so
   nothing in them may load external resources. The spec enforces this.
5. Run the verification spec and make sure your snippet's assertions pass:

   ```sh
   pnpm exec playwright test src/features/__tests__/customCssSnippets.spec.ts --workers=1
   ```

   The spec looks snippets up by `id`. Adding a snippet for a new page
   type means extending the spec's assertions for it, not just adding data.
   Watch-history effects (for example dimming watched rows) need the signed-in
   auth profile (`pnpm test:auth`) to have rows to assert against; without one
   the spec records a named skip instead of a false pass.

6. Set `lastVerified` to the date you verified the selectors. Re-check and
   bump it when YouTube or the related markup handling changes.
