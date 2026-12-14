# Jogo Bonito

Use Node 26 and the pnpm version in package.json via Corepack. Run `pnpm dev` on port 4000, `pnpm format:check`, `pnpm lint`, `pnpm check`, `pnpm test`, `pnpm build` and then `pnpm test:browser`. The built version runs with `pnpm preview`. Declare direct imports explicitly under pnpm strict resolution.

## Architecture

Astro generates static HTML in `dist/`. Vercel deploys main to production. Preview builds are noindex and omit analytics. No Contentful or Pages CMS credentials are required to build. Keep raw exports and unpublished data outside this public repository.

- `src/content.config.ts` defines Markdown post and JSON tag schemas. Keep `.pages.yml`, validation and the schemas consistent.
- `src/lib/blog.ts` orders and filters posts, resolves tags and selects related articles. Preserve tag order for related articles and use `src/lib/sort-tags.ts` for display.
- `src/lib/markdown.mjs` handles link attributes, validated provider embeds and body word counts. Never render arbitrary HTML from article text.
- Pages under `src/pages/` generate `/`, `/page/<page>`, `/post/<slug>` and `/tag/<slug>/<page>`. The first archive page is `/`. Vercel redirects /page/0 and /page/1 there.
- `src/components/Layout.astro` sets metadata, Greek fonts, analytics and the initial theme. Astro renders the controls as HTML and native TypeScript handles interactions. Theme changes use the `jogo-theme` event.
- Use `@jogo/*` for imports rooted at `src/`. Keep UI text, accessibility labels and feedback in Greek.

## Styling

Tailwind v4 runs through Vite. Use semantic color tokens in `src/styles/globals.css`, `prose dark:prose-invert` on articles, Inter for body text and Roboto Condensed for headings. Preserve keyboard navigation and both color schemes.

### Component conventions

Use typed Astro components and static templates. Use native dialogs for archive search and mobile navigation, and popovers for desktop topics and theme selection. Keep the Greek fuzzy matcher in `src/lib/search.ts` shared between both searches.
