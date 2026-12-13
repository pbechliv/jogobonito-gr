# Jogo Bonito

Use Node 24 and the pnpm version in package.json via Corepack. Run `pnpm dev` on port 4000, `pnpm lint`, `pnpm check`, `pnpm test`, `pnpm build` and then `pnpm test:browser`. The built version runs with `pnpm preview`. Declare direct imports explicitly under pnpm strict resolution.

## Architecture

Astro generates static HTML in `dist/`. The feature branch is a three-article preview. Keep the Vercel production guard until cutover is approved. No Contentful or Pages CMS credentials are required to build. Keep raw exports and unpublished data outside this public repository.

- `src/content.config.ts` defines Markdown post and JSON tag schemas. Keep `.pages.yml`, validation and the schemas consistent.
- `src/lib/blog.ts` orders and filters posts, resolves tags and selects related articles. Preserve tag order for related articles and use `src/lib/sort-tags.ts` for display.
- `src/lib/markdown.mjs` handles link attributes, validated provider embeds and body word counts. Never render arbitrary HTML from article text.
- Pages under `src/pages/` generate `/`, `/page/<page>`, `/post/<slug>` and `/tag/<slug>/<page>`. The first archive page is `/`. Vercel redirects /page/0 and /page/1 there.
- `src/components/Layout.astro` sets metadata, Greek fonts, analytics and the initial theme. Only the header and share controls hydrate. Theme changes use the `jogo-theme` event.
- Use `@jogo/*` for imports rooted at `src/`. Keep UI text, accessibility labels and feedback in Greek.

## Styling

Tailwind v4 runs through Vite. Use semantic color tokens in `src/styles/globals.css`, `prose dark:prose-invert` on articles, Inter for body text and Roboto Condensed for headings. Preserve keyboard navigation and both color schemes.

### UI Primitives (Base UI)

The wrappers in `src/components/ui/` are built on **`@base-ui/react`** (not Radix — the project was migrated off `radix-ui`; see `.migration/`). When editing or adding primitives, use Base UI idioms, never Radix ones:

- **`render` prop, not `asChild`**: `<Trigger render={<Button />}>…</Trigger>`. Children go on the wrapping component, not inside the rendered element.
- **State via presence attributes**: `data-open` / `data-closed` (not `data-[state=open]`), `data-highlighted` for menu item highlight (not `:focus`), `data-active` for tabs (not `data-[state=active]`), `data-popup-open` for submenu triggers.
- **Positioning model**: overlays render `Portal > Positioner > Popup`. Positioning props (`align`, `side`, `sideOffset`, `alignOffset`) MUST be forwarded to `Positioner`, never left to fall through onto `Popup`.
- **CSS vars**: `--transform-origin`, `--available-height`, `--anchor-width` (not the `--radix-*` names).
- **Animations**: transitions driven by `data-starting-style:` / `data-ending-style:`, not keyframe `animate-in`/`animate-out`.
- Part names differ from Radix: dialog `Overlay`→`Backdrop`, `Content`→`Popup`; tabs `Trigger`→`Tab`, `Content`→`Panel`; menu `Label`→`GroupLabel`, `Sub`→`SubmenuRoot`, `ItemIndicator`→`CheckboxItemIndicator`/`RadioItemIndicator`.
- `button.tsx` wraps the real `@base-ui/react/button` primitive.

### Component conventions

Prefer typed props and arrow functions for custom React components. Keep generated UI primitives in `src/components/ui/` unchanged. Use static Astro templates by default. Hydrate only interactive components.
